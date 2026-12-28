"""Support workflow, publication status and workspace configuration."""
from alembic import op
import sqlalchemy as sa

revision="003"
down_revision="002"
fields={
    "users":[sa.Column("active",sa.Boolean(),nullable=False,server_default=sa.true())],
    "articles":[sa.Column("published",sa.Boolean(),nullable=False,server_default=sa.true())],
    "tickets":[sa.Column("category",sa.String(),server_default="General")],
    "ai_settings":[sa.Column("options",sa.JSON())],
    "ai_usage":[sa.Column(name,typ()) for name,typ in [
        ("answer",sa.Integer),("question",sa.Integer),
        ("outcome",sa.String),("gap",sa.String),("addressed",sa.Integer)]]
}

def upgrade():
    inspector=sa.inspect(op.get_bind())
    for table,columns in fields.items():
        existing={c['name'] for c in inspector.get_columns(table)}
        for column in columns:
            if column.name not in existing:
                op.add_column(table,column)
                if column.name=="answer":
                    op.create_index("ix_ai_usage_answer",table,["answer"],unique=True)

def downgrade():
    with op.batch_alter_table("ai_usage",recreate="always") as batch:
        for col in fields["ai_usage"]:
            batch.drop_column(col.name)
    for table in ("users","articles","tickets","ai_settings"):
        op.drop_column(table,fields[table][0].name)
