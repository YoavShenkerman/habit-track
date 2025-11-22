from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database.database import get_db
from ..database.models import Group, GroupMember, User, GroupHabit, GroupHabitLog, JoinRequest
from ..schemas import groups as schemas
from ..routers.auth import get_current_user
import uuid
import os
import redis
import json
from google import genai
from dotenv import load_dotenv
from datetime import datetime, timezone, timedelta


router = APIRouter(
    prefix="/groups",
    tags=["groups"]
)

dotenv_path = os.path.join(os.path.dirname(__file__), ".env")
load_dotenv(dotenv_path)
client = genai.Client()

r = redis.Redis(host="localhost", port=6379, db=0, decode_responses=True)


def get_membership(group_id: int, db: Session, current_user: User):
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == current_user.id
    ).first()
    return membership

def generate_unique_code(db: Session):
    while True:
        join_code = str(uuid.uuid4())[:8]
        if not db.query(Group).filter(Group.code == join_code).first():
            return join_code


# Create new group
@router.post("/", response_model=schemas.GroupOut)
def create_group(
    group: schemas.GroupCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):

    if group.habit_unit not in ["time", "count"]:
        raise HTTPException(status_code=400, detail="Unit must be 'time' or 'count'")
    if group.habit_target <= 0:
        raise HTTPException(status_code=400, detail="Target must be positive")
    if group.habit_frequency_per_week < 1 or group.habit_frequency_per_week > 7:
        raise HTTPException(status_code=400, detail="Frequency must be between 1 and 7")

    # create unique join code
    join_code = generate_unique_code(db)

    new_group = Group(name=group.name, code=join_code, admin_id=current_user.id)
    db.add(new_group)
    db.flush()

    # create the single group habit
    group_habit = GroupHabit(
        group_id=new_group.id,
        name=group.habit_name,
        unit=group.habit_unit,
        target=group.habit_target,
        frequency_per_week=group.habit_frequency_per_week
    )
    db.add(group_habit)
    db.flush()

    # assign habit to group (one-to-one)
    new_group.habit = group_habit

    # add the creator as a member
    group_member = GroupMember(user_id=current_user.id, group_id=new_group.id)
    db.add(group_member)

    db.commit()
    db.refresh(new_group)

    return new_group


# Join existing group by code (send request)
@router.post("/join")
def join_group(
    data: schemas.GroupJoin,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    group = db.query(Group).filter(Group.code == data.code).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    existing_member = db.query(GroupMember).filter(
        GroupMember.group_id == group.id,
        GroupMember.user_id == current_user.id
    ).first()

    if existing_member:
        raise HTTPException(status_code=400, detail="Already a member")

    existing_request = db.query(JoinRequest).filter(
        JoinRequest.group_id == group.id,
        JoinRequest.user_id == current_user.id
    ).first()

    if existing_request:
        raise HTTPException(status_code=400, detail="Join request already sent")

    join_request = JoinRequest(group_id=group.id, user_id=current_user.id)
    db.add(join_request)
    db.commit()

    return {"message": "Join request sent. Wait for admin approval"}

# Get all join requests(only admin)
@router.get("/{group_id}/join_requests", response_model=list[schemas.JoinRequestOut])
def list_join_requests(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group or group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only admin can view join requests")

    join_requests = db.query(JoinRequest).filter(JoinRequest.group_id == group_id).all()

    result = []
    for jr in join_requests:
        result.append({
            "id": jr.id,
            "user_id": jr.user.id,
            "user_name": jr.user.name,
        })
    return result


# Get all join requests for user
@router.get("/my_join_requests", response_model=list[schemas.MyJoinRequestOut])
def get_my_pending_join_requests(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    join_requests = (
        db.query(JoinRequest)
        .filter(JoinRequest.user_id == current_user.id)
        .all()
    )

    result = []
    for jr in join_requests:
        result.append({
            "id": jr.id,
            "group_id": jr.group.id,
            "group_name": jr.group.name,
        })

    return result

# Delete join request
@router.delete("/my_join_requests/{request_id}/delete")
def delete_my_request(request_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    join_request = (
        db.query(JoinRequest)
        .filter(
            JoinRequest.user_id == current_user.id,
            JoinRequest.id == request_id
                )
    ).first()

    if not join_request:
        raise HTTPException(status_code=404, detail="Join request not found")

    db.delete(join_request)
    db.commit()

    return {"message": f"Join request deleted successfully!"}



# Approve join request(only admin)
@router.post("/{group_id}/join_requests/{request_id}/approve")
def approve_join_request(group_id: int, request_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group or group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only admin can approve requests")

    join_request = db.query(JoinRequest).filter(
        JoinRequest.id == request_id,
        JoinRequest.group_id == group_id
    ).first()
    if not join_request:
        raise HTTPException(status_code=404, detail="Join request not found")

    member = GroupMember(user_id=join_request.user_id, group_id=group_id)
    db.add(member)
    db.delete(join_request)
    db.commit()

    return {"message": f"{member.user.name} added to the group"}


# Reject join request(only admin)
@router.post("/{group_id}/join_requests/{request_id}/reject")
def reject_join_request(group_id: int, request_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    group = db.query(Group).filter(Group.id == group_id).first()
    if not group or group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only admin can reject requests")

    join_request = db.query(JoinRequest).filter(
        JoinRequest.id == request_id,
        JoinRequest.group_id == group_id
    ).first()
    if not join_request:
        raise HTTPException(status_code=404, detail="Join request not found")

    name = join_request.user.name
    db.delete(join_request)
    db.commit()

    return {"message": f"{name}'s join request rejected"}


# Get all groups of current user
@router.get("/", response_model=list[schemas.GroupOut])
def get_user_groups(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    groups = (
        db.query(Group)
        .join(GroupMember)
        .filter(GroupMember.user_id == current_user.id)
        .all()
    )
    return groups


# Get group details (with members and habit)
@router.get("/{group_id}", response_model=schemas.GroupDetail)
def get_group_detail(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db,current_user)
    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    group = db.query(Group).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    members = (
        db.query(User)
        .join(GroupMember, User.id == GroupMember.user_id)
        .filter(GroupMember.group_id == group.id)
        .all()
    )

    return schemas.GroupDetail(
        id=group.id,
        name=group.name,
        code=group.code,
        habit=group.habit,
        members=members
    )

# Leave certain group
@router.post("/{group_id}/leave")
def leave_group(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=404, detail="Not a member of this group")

    # check if member is admin
    group = db.query(Group).filter(Group.id == group_id).first()
    if group.admin_id == current_user.id:
        raise HTTPException(status_code=400, detail="Admin cannot leave the group. Assign a new admin first.")

    db.delete(membership)
    db.commit()
    return {"message": "Left the group successfully"}


@router.delete("/{group_id}")
def delete_group(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    group = (db.query(Group)
             .join(GroupMember)
             .filter(Group.id == group_id, GroupMember.user_id == current_user.id)
             .first())
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only admin can delete the group")

    # Delete members
    db.query(GroupMember).filter(GroupMember.group_id == group_id).delete()
    # Delete habit
    db.query(GroupHabit).filter(GroupHabit.group_id == group_id).delete()
    # Delete group
    db.delete(group)
    db.commit()

    return {"message": "Group deleted successfully"}

# Update group details
@router.put("/{group_id}", response_model=schemas.GroupDetail)
def update_group(group_id: int, group_update: schemas.GroupUpdate, db: Session = Depends(get_db),
                 current_user=Depends(get_current_user)):
    group = (db.query(Group)
             .join(GroupMember)
             .filter(Group.id == group_id, GroupMember.user_id == current_user.id)
             .first())
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only admin can update the group")

    # Update group name if provided
    if group_update.name is not None:
        group.name = group_update.name

    # Update group habit if provided
    if group_update.habit:
        group_habit = db.query(GroupHabit).filter(GroupHabit.group_id == group.id).first()
        if group_habit:
            if group_update.habit.name is not None:
                group_habit.name = group_update.habit.name
            if group_update.habit.unit is not None:
                if group_update.habit.unit not in ["time", "count"]:
                    raise HTTPException(status_code=400, detail="Unit must be 'time' or 'count'")
                group_habit.unit = group_update.habit.unit
            if group_update.habit.target is not None:
                if group_update.habit.target <= 0:
                    raise HTTPException(status_code=400, detail="Target must be positive")
                group_habit.target = group_update.habit.target
            if group_update.habit.frequency_per_week is not None:
                if group_update.habit.frequency_per_week < 1 or group_update.habit.frequency_per_week > 7:
                    raise HTTPException(status_code=400, detail="Frequency must be between 1 and 7")
                group_habit.frequency_per_week = group_update.habit.frequency_per_week

    db.commit()
    db.refresh(group)

    members = db.query(User).join(GroupMember).filter(GroupMember.group_id == group.id).all()

    return schemas.GroupDetail(
        id=group.id,
        name=group.name,
        code=group.code,
        habit=group.habit,
        members=members
    )


# Get all group members
@router.get("/{group_id}/members", response_model=list[schemas.UserOut])
def get_group_members(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    group = db.query(Group).filter(Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    members = db.query(User).join(GroupMember).filter(GroupMember.group_id == group.id).all()
    return members


# Change admin
@router.post("/{group_id}/change_admin")
def change_admin(
    group_id: int,
    data: schemas.ChangeAdminRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    group = (db.query(Group)
             .join(GroupMember)
             .filter(Group.id == group_id, GroupMember.user_id == current_user.id)
             .first())
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the current admin can change admin")

    # Check the other member is group member
    member = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == data.new_admin_id
    ).first()
    if not member:
        raise HTTPException(status_code=400, detail="New admin must be a member of the group")

    group.admin_id = data.new_admin_id
    db.commit()
    db.refresh(group)

    new_admin_user = db.query(User).filter(User.id == data.new_admin_id).first()

    return {"message": f"Admin changed successfully to user {new_admin_user.name}"}


# Remove member
@router.post("/{group_id}/remove_member")
def remove_member(
    group_id: int,
    data: schemas.RemoveMemberRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    group = (db.query(Group)
             .join(GroupMember)
             .filter(Group.id == group_id, GroupMember.user_id == current_user.id)
             .first())
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    if group.admin_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the admin can remove members")

    # Can't kick admin
    if data.user_id == group.admin_id:
        raise HTTPException(status_code=400, detail="Cannot remove the admin from the group")

    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=404, detail="User is not a member of the group")

    db.delete(membership)
    db.commit()

    removed_user = db.query(User).filter(User.id == data.user_id).first()


    return {"message": f"{removed_user.name} removed from the group successfully"}


# Get weekly AI summary for a group member
@router.get("/{group_id}/members/{member_id}/weekly_summary")
def get_group_member_weekly_summary(
        group_id: int,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user)
):
    redis_key = f"weekly_summary:{current_user.id}:{group_id}"

    cached_summary = r.get(redis_key)
    if cached_summary:
        return {"cached": True, **json.loads(cached_summary)}

    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=404, detail="Membership not found")

    group_habit = db.query(GroupHabit).filter(GroupHabit.group_id == group_id).first()
    if not group_habit:
        raise HTTPException(status_code=404, detail="Group habit not found")

    now = datetime.now(timezone.utc)
    days_to_sunday = (now.weekday() + 1) % 7
    week_start = (now - timedelta(days=days_to_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
    week_end = week_start + timedelta(days=6, hours=23, minutes=59, seconds=59)

    logs = db.query(GroupHabitLog).filter(
        GroupHabitLog.group_habit_id == group_habit.id,
        GroupHabitLog.user_id == current_user.id,
        GroupHabitLog.date >= week_start,
        GroupHabitLog.date <= week_end
    ).order_by(GroupHabitLog.date.asc()).all()

    if logs:
        values = [log.value for log in logs]
        avg_val = sum(values) / len(values)
        success_days = sum(1 for v in values if v >= group_habit.target)
        log_days = len(values)
        log_rate = log_days / group_habit.frequency_per_week
        success_rate = success_days / group_habit.frequency_per_week

    else:
        values = []
        avg_val = 0
        success_days = 0
        log_days = 0
        log_rate = 0
        success_rate = 0


    db.commit()

    logs_text = "\n".join([f"{log.date.date()}: {log.value}" for log in logs])
    prompt = f"""
    Group Habit Summary for {current_user.name}:

    Group Habit Name: {group_habit.name}
    Member: {current_user.name}
    Unit: {group_habit.unit}
    Target: {group_habit.target}
    Logs this week:
    {logs_text}

    Summary statistics:
    - Average value: {avg_val:.2f}
    - Success days this week: {success_days}
    - Success rate: {success_rate:.2%}
    - Log days this week: {log_days}
    - Log rate: {log_rate:.2%}


    Please provide a concise, friendly summary for {current_user.name} and include actionable recommendations. 
    Specifically, advise whether the member should:
    - Continue the habit as is
    - Increase frequency, duration, or amount
    - Decrease frequency, duration, or amount
    
    using the actual numbers and translating the unit to human-readable form:
    - 'time' = minutes
    - 'count' = repetitions

    Base your suggestions on the log rate, success rate, and weekly log values.
    
    **Do not use placeholders like [Group Habit] or [number] or [Member Name], write the real values.**
    """

    try:
        response = client.models.generate_content(
            model="gemini-2.5-flash-lite",
            contents=prompt
        )
        ai_summary = response.text

        while "**" in ai_summary:
            ai_summary = ai_summary.replace("**", "")
        while "\n\n" in ai_summary:
            ai_summary = ai_summary.replace("\n\n", "\n")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {e}")

    result = {
        "group_id": group_id,
        "member_id": current_user.id,
        "member_name": current_user.name,
        "habit_name": group_habit.name,
        "unit": group_habit.unit,
        "target": group_habit.target,
        "logs": [{"date": log.date, "value": log.value} for log in logs],
        "values": values,
        "avg_value": avg_val,
        "success_days": success_days,
        "success_rate": success_rate,
        "ai_summary": ai_summary
    }
    r.setex(redis_key, timedelta(hours=24), json.dumps(result, default=str))

    return {"cached": False, **result}


# Get aggregated stats for a habit (for graphs)
@router.get("/{group_id}/members/{member_id}/stats")
def get_group_habit_stats(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=404, detail="Membership not found")

    group_habit = db.query(GroupHabit).filter(GroupHabit.group_id == group_id).first()
    if not group_habit:
        raise HTTPException(status_code=404, detail="Group habit not found")


    logs = db.query(GroupHabitLog).filter(
        GroupHabitLog.group_habit_id == group_habit.id,
        GroupHabitLog.user_id == membership.user_id
    ).order_by(GroupHabitLog.date.asc()).all()
    if not logs:
        return {"group_habit_id": group_habit.id, "weekly_stats": []}

    # Calculate success rate over time (per week)
    data = {}
    for log in logs:
        days_since_sunday = (log.date.weekday() + 1) % 7
        week_start = (log.date - timedelta(days=days_since_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
        key = week_start.date()
        if key not in data:
            data[key] = []
        data[key].append(log.value)

    weekly_stats = [
        {
            "week": week,
            "avg_value": sum(vals) / len(vals),
            "success_days": sum(1 for v in vals if v >= group_habit.target),
            "total_days": len(vals),
            "log_rate" : len(vals) / group_habit.frequency_per_week,
            "success_rate": sum(1 for v in vals if v >= group_habit.target) / len(vals)
        }
        for week, vals in data.items()
    ]

    return {"group_habit_id": group_habit.id, "weekly_stats": weekly_stats}


# Monthly leaderboard
@router.get("/{group_id}/leaderboard/monthly")
def get_monthly_leaderboard(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    members = db.query(GroupMember).join(User).filter(
        GroupMember.group_id == group_id
    ).order_by(GroupMember.monthly_log_sum.desc()).all()

    leaderboard = [
        {
            "user_id": m.user_id,
            "user_name": m.user.name,
            "monthly_log_sum": m.monthly_log_sum,
        }
        for m in members
    ]

    return {"group_id": group_id, "leaderboard": leaderboard}


# All-time leaderboard
@router.get("/{group_id}/leaderboard/alltime")
def get_alltime_leaderboard(group_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    membership = get_membership(group_id, db, current_user)

    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    members = db.query(GroupMember).join(User).filter(
        GroupMember.group_id == group_id
    ).order_by(GroupMember.alltime_log_sum.desc()).all()

    leaderboard = [
        {
            "user_id": m.user_id,
            "user_name": m.user.name,
            "alltime_log_sum": m.alltime_log_sum,
        }
        for m in members
    ]

    return {"group_id": group_id, "leaderboard": leaderboard}

