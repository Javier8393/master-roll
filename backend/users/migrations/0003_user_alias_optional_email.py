from django.db import migrations, models


def populate_aliases(apps, schema_editor):
    User = apps.get_model("users", "User")
    User.objects.using(schema_editor.connection.alias).update(alias=models.F("username"))


class Migration(migrations.Migration):
    dependencies = [("users", "0002_admin_flag_sync_and_ci_username")]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="email",
            field=models.EmailField(blank=True, editable=False, max_length=254),
        ),
        migrations.AddField(
            model_name="user",
            name="alias",
            field=models.CharField(default="", max_length=150),
            preserve_default=False,
        ),
        migrations.RunPython(populate_aliases, migrations.RunPython.noop),
    ]
