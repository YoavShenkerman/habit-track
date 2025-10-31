from pydantic import BaseModel

class HabitBase(BaseModel):
    name: str
    unit: str  # time / count
    target: int

class HabitCreate(HabitBase):
    pass

class HabitOut(HabitBase):
    id: int
    user_id: int

    model_config = {
        "from_attributes": True
    }
