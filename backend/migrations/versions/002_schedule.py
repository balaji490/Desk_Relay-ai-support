"""Extend notifications to support private timed calendar events."""
from alembic import op
import sqlalchemy as sa
revision="002"
down_revision="001"

def upgrade():
    columns=sa.inspect(op.get_bind()).get_columns("notifications")
    if not any(c["name"]=="schedule" for c in columns):
        op.add_column("notifications",sa.Column("schedule",sa.JSON(),nullable=True))

def downgrade():
    op.drop_column("notifications","schedule")
