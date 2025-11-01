from pydantic import BaseModel
from datetime import date
from typing import Optional

class HabitLogBase(BaseModel):
    habit_id: int
    value: int
    date: Optional[date] = None  # if None use date.today()

class HabitLogCreate(HabitLogBase):
    pass

class HabitLogUpdate(BaseModel):
    value: Optional[int] = None
    date: Optional[date] = None

class HabitLogOut(HabitLogBase):
    id: int
    date: date

    class Config:
        orm_mode = True

# Optional: schema עבור weekly summary
class HabitLogWeeklySummary(BaseModel):
    habit_id: int
    streak: int
    average: float
    success_rate: float
    ai_feedback: Optional[str]
