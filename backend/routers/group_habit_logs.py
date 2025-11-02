from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..schemas import group_habit_logs as schemas
from ..database.database import get_db
from ..database.models import GroupHabit, GroupHabitLog, GroupMember, User
from ..routers.auth import get_current_user

router = APIRouter(
    prefix="/group_habit_logs",
    tags=["group_habit_logs"]
)

# Create or update daily log
@router.post("/", response_model=schemas.GroupHabitLogOut)
def create_group_log(log: schemas.GroupHabitLogCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Check if member
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == log.group_id,
        GroupMember.user_id == current_user.id
    ).first()
    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    # Get habit
    group_habit = db.query(GroupHabit).filter(GroupHabit.group_id == log.group_id).first()
    if not group_habit:
        raise HTTPException(status_code=404, detail="Group habit not found")

    if log.value <= 0:
        raise HTTPException(status_code=400, detail="Value must be positive")

    log_datetime = log.date or datetime.now(timezone.utc)

    existing_log = db.query(GroupHabitLog).filter(
        GroupHabitLog.group_habit_id == group_habit.id,
        GroupHabitLog.user_id == current_user.id,
        GroupHabitLog.date == log_datetime
    ).first()

    if existing_log:
        existing_log.value = log.value
        db.commit()
        db.refresh(existing_log)
        return existing_log

    new_log = GroupHabitLog(
        group_id=log.group_id,
        group_habit_id=group_habit.id,
        user_id=current_user.id,
        value=log.value,
        date=log_datetime
    )
    db.add(new_log)
    db.commit()
    db.refresh(new_log)
    return new_log

# Get all logs for a user in a group
@router.get("/{group_id}", response_model=list[schemas.GroupHabitLogOut])
def get_group_logs(group_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Check member
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == current_user.id
    ).first()
    if not membership:
        raise HTTPException(status_code=403, detail="User is not a member of this group")

    logs = (db.query(GroupHabitLog)
            .filter(GroupHabitLog.group_id == group_id,
                    GroupHabitLog.user_id == current_user.id)
            .order_by(GroupHabitLog.date.asc())
            .all())
    return logs

# Update existing log
@router.put("/{log_id}", response_model=schemas.GroupHabitLogOut)
def update_group_log(log_id: int, log_update: schemas.GroupHabitLogUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = (db.query(GroupHabitLog)
           .join(GroupHabit)
           .join(GroupMember, (GroupMember.user_id == current_user.id) & (GroupMember.user_id == current_user.id))
           .filter(GroupHabitLog.id == log_id)
           .first())
    if not log:
        raise HTTPException(status_code=404, detail="GroupHabitLog not found")

    for key, value in log_update.model_dump().items():
        if value is not None:
            if key == "value" and value <= 0:
                raise HTTPException(status_code=400, detail="Value must be positive")
            setattr(log, key, value)

    db.commit()
    db.refresh(log)
    return log

# Delete a log
@router.delete("/{log_id}")
def delete_group_log(log_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    log = (db.query(GroupHabitLog)
           .join(GroupHabit)
           .join(GroupMember, (GroupMember.user_id == current_user.id) & (GroupMember.user_id == current_user.id))
           .filter(GroupHabitLog.id == log_id)
           .first())
    if not log:
        raise HTTPException(status_code=404, detail="GroupHabitLog not found")

    membership = db.query(GroupMember).filter(
        GroupMember.group_id == log.group_id,
        GroupMember.user_id == current_user.id
    ).first()
    if not membership:
        raise HTTPException(status_code=404, detail="Membership not found")

    group_habit = db.query(GroupHabit).filter(GroupHabit.id == log.group_habit_id).first()

    now = datetime.now(timezone.utc)
    days_to_sunday = (now.weekday() + 1) % 7
    week_start = (now - timedelta(days=days_to_sunday)).replace(hour=0, minute=0, second=0, microsecond=0)
    two_weeks_ago = week_start - timedelta(days=7)

    db.delete(log)
    db.commit()
    if two_weeks_ago <= log.date <= week_start:
         logs_count = db.query(GroupHabitLog).filter(
             GroupHabitLog.group_habit_id == group_habit.id,
             GroupHabitLog.user_id == current_user.id,
             GroupHabitLog.date >= two_weeks_ago,
             GroupHabitLog.date <= week_start
         ).count()
         if logs_count >= group_habit.frequency_per_week:
             membership.streak = 1
         else:
             membership.streak = 0
             db.commit()
             return {"message": "Old GroupHabitLog deleted - streak reset.",
                     "streak": membership.streak}


    else:
        membership.streak = 0
        db.commit()
        return {"message": "Old GroupHabitLog deleted (older than 2 weeks) - streak reset.", "streak": membership.streak}

    db.commit()

    return {"message": "GroupHabitLog deleted successfully", "streak": membership.streak}
