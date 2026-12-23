"""Import every model here so Base.metadata knows all tables (Alembic autogenerate relies on it)."""

from app.models.bank_account import AccountType, BankAccount
from app.models.bank_logo import BankLogo
from app.models.base import Base
from app.models.budget_plan import BudgetPlan, BudgetPlanItem, PlanGroup
from app.models.category import Category, CategoryKind
from app.models.credit_card import CardNetwork, CreditCard
from app.models.expense_share import ExpenseShare
from app.models.import_mapping import ImportMapping
from app.models.monthly_snapshot import MonthlySnapshot
from app.models.person import Person
from app.models.person_adjustment import PersonAdjustment
from app.models.sms_message import MerchantRule, SmsMessage, SmsStatus
from app.models.transaction import Transaction, TransactionKind

__all__ = [
    "AccountType",
    "BankAccount",
    "BankLogo",
    "Base",
    "BudgetPlan",
    "BudgetPlanItem",
    "CardNetwork",
    "Category",
    "CategoryKind",
    "CreditCard",
    "ExpenseShare",
    "ImportMapping",
    "MerchantRule",
    "MonthlySnapshot",
    "Person",
    "PersonAdjustment",
    "PlanGroup",
    "SmsMessage",
    "SmsStatus",
    "Transaction",
    "TransactionKind",
]
