from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from .database import Base
from datetime import datetime,timezone

# -------------------------
# User
# -------------------------
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)

    habits = relationship("Habit", back_populates="user")
    groups = relationship("GroupMember", back_populates="user")
    notifications = relationship("Notification", back_populates="user")

# -------------------------
# Habit
# -------------------------
class Habit(Base):
    __tablename__ = "habits"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    unit = Column(String)  # time / count
    target = Column(Integer)

    user = relationship("User", back_populates="habits")
    logs = relationship("HabitLog", back_populates="habit")

# -------------------------
# HabitLog
# -------------------------
class HabitLog(Base):
    __tablename__ = "habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    habit_id = Column(Integer, ForeignKey("habits.id"))
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    value = Column(Integer)

    habit = relationship("Habit", back_populates="logs")

# -------------------------
# Group
# -------------------------
class Group(Base):
    __tablename__ = "groups"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)
    code = Column(String, unique=True)  # קוד הצטרפות

    members = relationship("GroupMember", back_populates="group")
    habit_logs = relationship("GroupHabitLog", back_populates="group")
    notifications = relationship("Notification", back_populates="group")

# -------------------------
# GroupMember
# -------------------------
class GroupMember(Base):
    __tablename__ = "group_members"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    group_id = Column(Integer, ForeignKey("groups.id"))

    user = relationship("User", back_populates="groups")
    group = relationship("Group", back_populates="members")

# -------------------------
# GroupHabitLog
# -------------------------
class GroupHabitLog(Base):
    __tablename__ = "group_habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"))
    habit_id = Column(Integer, ForeignKey("habits.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    value = Column(Integer)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    group = relationship("Group", back_populates="habit_logs")
    habit = relationship("Habit")
    user = relationship("User")

# -------------------------
# Notification
# -------------------------
class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=True)
    message = Column(String)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    type = Column(String)  # daily_reminder / weekly_summary / group_message

    user = relationship("User", back_populates="notifications")
    group = relationship("Group", back_populates="notifications")
