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

# Create new group
@router.post("/", response_model=schemas.GroupOut)
def create_group(
    group: schemas.GroupCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # create unique join code
    join_code = str(uuid.uuid4())[:8]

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

