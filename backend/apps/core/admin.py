from django.contrib import admin

from .models import Subscription


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'name', 'amount', 'billing_date', 'payment_method', 'status', 'continue_next_month')
    list_filter = ('status', 'payment_method', 'continue_next_month')
    search_fields = ('name', 'description', 'user__username')
