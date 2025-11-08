from pydantic import BaseModel
from typing import List, Optional
from backend.schemas.auth import UserOut
from datetime import datetime



# -------------------------------------------------------
# בסיסי: יצירה / הצטרפות
# -------------------------------------------------------

class GroupCreate(BaseModel):
    name: str
    habit_name: str
    habit_unit: str
    habit_target: int
    habit_frequency_per_week: int



class GroupJoin(BaseModel):
    code: str


# -------------------------------------------------------
# Outputs
# -------------------------------------------------------

class GroupHabitOut(BaseModel):
    name: str
    unit: str
    target: int
    frequency_per_week: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }

class GroupOut(BaseModel):
    id: int
    name: str
    code: str
    habit: GroupHabitOut
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }


class GroupMemberOut(BaseModel):
    id: int
    user_id: int
    group_id: int
    streak: int
    created_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }


class GroupDetail(BaseModel):
    id: int
    name: str
    code: str
    habit: GroupHabitOut
    members: List[UserOut]
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }


class JoinRequestOut(BaseModel):
    id: int
    user_id: int
    user_name: str

    model_config = {
        "from_attributes": True
    }


class MyJoinRequestOut(BaseModel):
    id: int
    group_id: int
    group_name: str

    model_config = {
        "from_attributes": True
    }


# -------------------------------------------------------
# Update Group
# -------------------------------------------------------

class GroupHabitUpdate(BaseModel):
    name: Optional[str] = None
    unit: Optional[str] = None
    target: Optional[int] = None
    frequency_per_week: Optional[int] = None


class GroupUpdate(BaseModel):
    name: Optional[str] = None
    habit: Optional[GroupHabitUpdate] = None

class ChangeAdminRequest(BaseModel):
    new_admin_id: int

class RemoveMemberRequest(BaseModel):
    user_id: int

