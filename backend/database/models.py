from sqlalchemy import Column, Integer, String, ForeignKey, Date, DateTime, Enum, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.database.database import Base
import enum

# -------------------------
# Enum Types
# -------------------------
class NotificationType(enum.Enum):
    daily_reminder = "daily_reminder"
    weekly_summary = "weekly_summary"
    group_message = "group_message"

# -------------------------
# User
# -------------------------
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    name = Column(String, index=True, nullable=False,)
    is_verified = Column(Boolean, index=True, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


    habits = relationship("Habit", back_populates="user", cascade="all, delete-orphan")
    groups = relationship("GroupMember", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    group_logs = relationship("GroupHabitLog", back_populates="user", cascade="all, delete-orphan")
    join_requests = relationship("JoinRequest", back_populates="user", cascade="all, delete-orphan")

# -------------------------
# Habit
# -------------------------
class Habit(Base):
    __tablename__ = "habits"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    unit = Column(String, nullable=False)  # time / count
    target = Column(Integer, nullable=False)
    frequency_per_week = Column(Integer, nullable=False, default=7)
    streak = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    user = relationship("User", back_populates="habits")
    logs = relationship("HabitLog", back_populates="habit", cascade="all, delete-orphan")

# -------------------------
# HabitLog
# -------------------------
class HabitLog(Base):
    __tablename__ = "habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    habit_id = Column(Integer, ForeignKey("habits.id"), nullable=False)
    date = Column(DateTime, nullable=False)
    value = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    habit = relationship("Habit", back_populates="logs")

# -------------------------
# Group
# -------------------------
class Group(Base):
    __tablename__ = "groups"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    code = Column(String, unique=True, nullable=False)  # קוד הצטרפות
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    habit = relationship("GroupHabit", uselist=False, back_populates="group", cascade="all, delete-orphan")

    members = relationship("GroupMember", back_populates="group", cascade="all, delete-orphan")
    habit_logs = relationship("GroupHabitLog", back_populates="group", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="group", cascade="all, delete-orphan")
    admin = relationship("User")  # מאפשר גישה לאובייקט המשתמש המנהל
    join_requests = relationship("JoinRequest", back_populates="group", cascade="all, delete-orphan")

# -------------------------
# JoinRequest
# -------------------------
class JoinRequest(Base):
    __tablename__ = "join_requests"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    group = relationship("Group", back_populates="join_requests")
    user = relationship("User", back_populates="join_requests")

# -------------------------
# GroupMember
# -------------------------
class GroupMember(Base):
    __tablename__ = "group_members"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=False)
    streak = Column(Integer, nullable=False, default=0)
    alltime_log_sum = Column(Integer, nullable=False, default=0)
    monthly_log_sum = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="groups")
    group = relationship("Group", back_populates="members")

# -------------------------
# GroupHabit – הרגל קבוצתי
# -------------------------
class GroupHabit(Base):
    __tablename__ = "group_habits"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"), unique=True, nullable=False)
    name = Column(String, nullable=False)
    unit = Column(String, nullable=False)  # time / count
    frequency_per_week = Column(Integer, nullable=False, default=7)
    target = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    group = relationship("Group", back_populates="habit")
    logs = relationship("GroupHabitLog", back_populates="habit", cascade="all, delete-orphan")

# -------------------------
# GroupHabitLog
# -------------------------
class GroupHabitLog(Base):
    __tablename__ = "group_habit_logs"
    id = Column(Integer, primary_key=True, index=True)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=False)
    group_habit_id = Column(Integer, ForeignKey("group_habits.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    value = Column(Integer, nullable=False)
    date = Column(DateTime, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    group = relationship("Group", back_populates="habit_logs")
    habit = relationship("GroupHabit", back_populates="logs")
    user = relationship("User", back_populates="group_logs")

# -------------------------
# Notification
# -------------------------
class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    group_id = Column(Integer, ForeignKey("groups.id"), nullable=True)
    message = Column(String, nullable=False)
    date = Column(DateTime, nullable=False)
    type = Column(Enum(NotificationType), nullable=False)  # daily_reminder / weekly_summary / group_message
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")
    group = relationship("Group", back_populates="notifications")
