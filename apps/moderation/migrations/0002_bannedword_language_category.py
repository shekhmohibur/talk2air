# Adds language + category to BannedWord so the filter can be managed
# per language (English / Bangla / Banglish) and per category
# (profanity / sexual / spam / other) from the admin panel.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('moderation', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='bannedword',
            name='language',
            field=models.CharField(choices=[('en', 'English'), ('bn', 'Bangla (\u09ac\u09be\u0982\u09b2\u09be)'), ('bn-roman', 'Banglish (Romanized Bangla)')], default='en', max_length=10),
        ),
        migrations.AddField(
            model_name='bannedword',
            name='category',
            field=models.CharField(choices=[('profanity', 'Profanity / Abuse'), ('sexual', 'Sexual / Explicit'), ('spam', 'Spam / Scam'), ('other', 'Other')], default='profanity', max_length=10),
        ),
    ]
