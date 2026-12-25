"""Add persistent audit logs without changing existing clinical tables.

Revision ID: 4f01a9d5c301
Revises: 11a2e23ff1fa
"""
from alembic import op
import sqlalchemy as sa

revision = "4f01a9d5c301"
down_revision = "11a2e23ff1fa"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("event_key", sa.String(64), nullable=False),
        sa.Column("ip_address", sa.String(45), nullable=False),
        sa.Column("endpoint", sa.String(255), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("method", sa.String(16), nullable=True),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("ingested_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("source", sa.String(20), server_default="http", nullable=False),
        sa.UniqueConstraint("event_key", name="uq_audit_logs_event_key"),
        sa.CheckConstraint("status_code BETWEEN 100 AND 599", name="ck_audit_logs_status_code"),
        sa.CheckConstraint("source IN ('http', 'legacy_memory')", name="ck_audit_logs_source"),
    )
    op.create_index("ix_audit_logs_status_endpoint", "audit_logs", ["status_code", "endpoint"])


def downgrade():
    op.drop_index("ix_audit_logs_status_endpoint", table_name="audit_logs")
    op.drop_table("audit_logs")