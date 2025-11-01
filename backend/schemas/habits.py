from typing import Optional
from pydantic import BaseModel

class HabitBase(BaseModel):
    name: str
    unit: str  # time / count
    target: int

class HabitCreate(HabitBase):
    pass

class HabitUpdate(BaseModel):
    name: Optional[str] = None
    unit: Optional[str] = None
    target: Optional[int] = None

class HabitOut(HabitBase):
    id: int
    user_id: int

    model_config = {
        "from_attributes": True
    }
