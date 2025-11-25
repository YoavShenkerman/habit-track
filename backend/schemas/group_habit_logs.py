from pydantic import BaseModel, Field
from datetime import datetime, timezone
from typing import Optional

class GroupHabitLogBase(BaseModel):
    group_id: int
    user_id: int
    value: int
    date: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )

class GroupHabitLogCreate(BaseModel):
    group_id: int
    value: int
    date: Optional[datetime] = None

class GroupHabitLogUpdate(BaseModel):
    value: Optional[int] = None
    date: Optional[datetime] = None

class GroupHabitLogOut(GroupHabitLogBase):
    id: int
    date: datetime
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }
