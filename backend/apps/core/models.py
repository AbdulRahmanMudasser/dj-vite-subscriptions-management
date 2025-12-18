from django.conf import settings
from django.db import models
from django.utils import timezone


class Subscription(models.Model):
    class PaymentMethod(models.TextChoices):
        CARD = 'card', 'Card'
        BANK = 'bank', 'Bank transfer'
        CASH = 'cash', 'Cash'
        PAYPAL = 'paypal', 'PayPal'
        OTHER = 'other', 'Other'

    class Status(models.TextChoices):
        ACTIVE = 'active', 'Active'
        CANCELED = 'canceled', 'Canceled'

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='subscriptions')
    name = models.CharField(max_length=120)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.TextField(blank=True)
    billing_date = models.DateField()
    continue_next_month = models.BooleanField(default=True)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.CARD)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    canceled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def cancel(self):
        if self.status == self.Status.CANCELED:
            return
        self.status = self.Status.CANCELED
        self.continue_next_month = False
        self.canceled_at = timezone.now()

    def __str__(self) -> str:
        return f'{self.name} ({self.user_id})'
