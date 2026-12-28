"""Session-scoped browser subscriptions, revoked on sign out."""
from alembic import op
import sqlalchemy as sa

revision="005"
down_revision="004"

def upgrade():
    if "push" not in {c["name"] for c in sa.inspect(op.get_bind()).get_columns("sessions")}:
        op.add_column("sessions",sa.Column("push",sa.JSON(none_as_null=True)))

def downgrade():
    op.drop_column("sessions","push")
