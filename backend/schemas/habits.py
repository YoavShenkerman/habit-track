from typing import Optional
from pydantic import BaseModel
from datetime import datetime

class HabitBase(BaseModel):
    name: str
    unit: str  # time / count
    target: int
    frequency_per_week: int = 7

class HabitCreate(HabitBase):
    pass

class HabitUpdate(BaseModel):
    name: Optional[str] = None
    unit: Optional[str] = None
    target: Optional[int] = None
    frequency_per_week: Optional[int] = None

class HabitOut(HabitBase):
    id: int
    user_id: int
    streak: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = {
        "from_attributes": True
    }
