from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database.database import get_db
from ..database.models import Group, GroupMember, User, GroupHabit
from ..schemas import groups as schemas
from ..routers.auth import get_current_user
import uuid

router = APIRouter(
    prefix="/groups",
    tags=["groups"]
)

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
	    target=group.habit_target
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


# Join existing group by code
@router.post("/join", response_model=schemas.GroupDetail)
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

    new_member = GroupMember(user_id=current_user.id, group_id=group.id)
    db.add(new_member)
    db.commit()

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
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == current_user.id
    ).first()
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
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == current_user.id
    ).first()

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
    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == current_user.id
    ).first()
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

    membership = db.query(GroupMember).filter(
        GroupMember.group_id == group_id,
        GroupMember.user_id == data.user_id
    ).first()

    if not membership:
        raise HTTPException(status_code=404, detail="User is not a member of the group")

    db.delete(membership)
    db.commit()

    removed_user = db.query(User).filter(User.id == data.user_id).first()


    return {"message": f"{removed_user.name} removed from the group successfully"}



