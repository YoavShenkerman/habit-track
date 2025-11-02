from pydantic import BaseModel, Field
from datetime import datetime, timezone
from typing import Optional

class HabitLogBase(BaseModel):
    habit_id: int
    value: int
    date: Optional[datetime] = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )

class HabitLogCreate(HabitLogBase):
    pass

class HabitLogUpdate(BaseModel):
    value: Optional[int] = None
    date: Optional[datetime] = None

class HabitLogOut(HabitLogBase):
    id: int
    date: datetime
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode = True

# Optional: schema עבור weekly summary
class HabitLogWeeklySummary(BaseModel):
    habit_id: int
    streak: int
    average: float
    success_rate: float
    ai_feedback: Optional[str]
