"""Distinguish admin policies from regular knowledge articles."""
from alembic import op
import sqlalchemy as sa

revision="004"
down_revision="003"

def upgrade():
    if "is_policy" not in {c["name"] for c in sa.inspect(op.get_bind()).get_columns("articles")}:
        op.add_column("articles",sa.Column("is_policy",sa.Boolean(),nullable=False,server_default=sa.false()))

def downgrade():
    op.drop_column("articles","is_policy")
