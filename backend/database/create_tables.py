from database import engine, Base
from models import User, Habit, HabitLog, Group, GroupMember, GroupHabitLog, Notification

Base.metadata.create_all(bind=engine)
print("All tables created!")
