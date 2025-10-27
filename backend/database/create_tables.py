from backend.database.database import engine, Base
from models import User, Habit, HabitLog, Group, GroupMember, GroupHabitLog, Notification

Base.metadata.create_all(bind=engine)
print("Database Creation completed successfully!")
