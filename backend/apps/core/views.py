import json
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db.models import Count, Q, Sum
from django.http import HttpRequest, JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .models import Subscription


def _json_error(message: str, status: int = 400):
    return JsonResponse({'detail': message}, status=status)


def _parse_json(request: HttpRequest):
    if not request.body:
        return {}, None
    try:
        return json.loads(request.body.decode('utf-8')), None
    except json.JSONDecodeError:
        return None, _json_error('Invalid JSON body.', status=400)


def _require_auth(request: HttpRequest):
    if request.user.is_authenticated:
        return None
    return _json_error('Authentication required.', status=401)


def _subscription_to_dict(s: Subscription):
    return {
        'id': s.id,
        'name': s.name,
        'amount': str(s.amount),
        'description': s.description,
        'billing_date': s.billing_date.isoformat(),
        'continue_next_month': s.continue_next_month,
        'payment_method': s.payment_method,
        'status': s.status,
        'canceled_at': s.canceled_at.isoformat() if s.canceled_at else None,
        'created_at': s.created_at.isoformat(),
        'updated_at': s.updated_at.isoformat(),
    }


@ensure_csrf_cookie
@require_http_methods(['GET'])
def csrf(request: HttpRequest):
    return JsonResponse({'ok': True})


@require_http_methods(['GET'])
def me(request: HttpRequest):
    if not request.user.is_authenticated:
        return JsonResponse({'authenticated': False, 'user': None})
    return JsonResponse(
        {
            'authenticated': True,
            'user': {
                'id': request.user.id,
                'username': request.user.get_username(),
            },
        }
    )


@require_http_methods(['POST'])
def register(request: HttpRequest):
    payload, err = _parse_json(request)
    if err:
        return err

    username = (payload or {}).get('username', '')
    password = (payload or {}).get('password', '')
    if not username or not password:
        return _json_error('username and password are required.', status=400)

    User = get_user_model()
    if User.objects.filter(username=username).exists():
        return _json_error('Username already exists.', status=409)

    user = User.objects.create_user(username=username, password=password)
    login(request, user)
    return JsonResponse({'ok': True})


@require_http_methods(['POST'])
def login_view(request: HttpRequest):
    payload, err = _parse_json(request)
    if err:
        return err

    username = (payload or {}).get('username', '')
    password = (payload or {}).get('password', '')
    user = authenticate(request, username=username, password=password)
    if user is None:
        return _json_error('Invalid username/password.', status=400)

    login(request, user)
    return JsonResponse({'ok': True})


@require_http_methods(['POST'])
def logout_view(request: HttpRequest):
    logout(request)
    return JsonResponse({'ok': True})


@require_http_methods(['GET', 'POST'])
def subscriptions(request: HttpRequest):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    if request.method == 'GET':
        subs = Subscription.objects.filter(user=request.user).order_by('-created_at')
        return JsonResponse({'results': [_subscription_to_dict(s) for s in subs]})

    payload, err = _parse_json(request)
    if err:
        return err

    name = (payload or {}).get('name', '').strip()
    amount_raw = (payload or {}).get('amount', None)
    billing_date_raw = (payload or {}).get('billing_date', None)

    if not name:
        return _json_error('name is required.', status=400)
    if amount_raw is None:
        return _json_error('amount is required.', status=400)
    if not billing_date_raw:
        return _json_error('billing_date is required.', status=400)

    try:
        amount = Decimal(str(amount_raw))
    except (InvalidOperation, TypeError):
        return _json_error('amount must be a number.', status=400)

    try:
        billing_date_value = date.fromisoformat(str(billing_date_raw))
    except ValueError:
        return _json_error('billing_date must be YYYY-MM-DD.', status=400)

    sub = Subscription.objects.create(
        user=request.user,
        name=name,
        amount=amount,
        description=(payload or {}).get('description', '').strip(),
        billing_date=billing_date_value,
        continue_next_month=bool((payload or {}).get('continue_next_month', True)),
        payment_method=(payload or {}).get('payment_method', Subscription.PaymentMethod.CARD),
    )
    return JsonResponse(_subscription_to_dict(sub), status=201)


@require_http_methods(['GET', 'PUT', 'DELETE'])
def subscription_detail(request: HttpRequest, subscription_id: int):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    try:
        sub = Subscription.objects.get(id=subscription_id, user=request.user)
    except Subscription.DoesNotExist:
        return _json_error('Subscription not found.', status=404)

    if request.method == 'GET':
        return JsonResponse(_subscription_to_dict(sub))

    if request.method == 'DELETE':
        sub.delete()
        return JsonResponse({'ok': True})

    payload, err = _parse_json(request)
    if err:
        return err

    if 'name' in payload:
        sub.name = str(payload.get('name', '')).strip()
    if 'description' in payload:
        sub.description = str(payload.get('description', '')).strip()
    if 'continue_next_month' in payload:
        sub.continue_next_month = bool(payload.get('continue_next_month'))
    if 'payment_method' in payload:
        sub.payment_method = str(payload.get('payment_method'))
    if 'amount' in payload:
        try:
            sub.amount = Decimal(str(payload.get('amount')))
        except (InvalidOperation, TypeError):
            return _json_error('amount must be a number.', status=400)
    if 'billing_date' in payload:
        try:
            sub.billing_date = date.fromisoformat(str(payload.get('billing_date')))
        except ValueError:
            return _json_error('billing_date must be YYYY-MM-DD.', status=400)
    if 'status' in payload:
        sub.status = str(payload.get('status'))

    sub.save()
    return JsonResponse(_subscription_to_dict(sub))


@require_http_methods(['POST'])
def cancel_subscription(request: HttpRequest, subscription_id: int):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    try:
        sub = Subscription.objects.get(id=subscription_id, user=request.user)
    except Subscription.DoesNotExist:
        return _json_error('Subscription not found.', status=404)

    sub.cancel()
    sub.save()
    return JsonResponse(_subscription_to_dict(sub))


@require_http_methods(['GET'])
def dashboard_stats(request: HttpRequest):
    auth_err = _require_auth(request)
    if auth_err:
        return auth_err

    qs = Subscription.objects.filter(user=request.user)
    active_qs = qs.filter(status=Subscription.Status.ACTIVE)

    totals = qs.aggregate(
        active_count=Count('id', filter=Q(status=Subscription.Status.ACTIVE)),
        canceled_count=Count('id', filter=Q(status=Subscription.Status.CANCELED)),
        active_monthly_total=Sum('amount', filter=Q(status=Subscription.Status.ACTIVE)),
    )

    active_monthly_total = totals.get('active_monthly_total') or Decimal('0')

    by_method = (
        active_qs.values('payment_method')
        .annotate(total=Sum('amount'), count=Count('id'))
        .order_by('payment_method')
    )

    today = timezone.localdate()
    upcoming_until = today + timedelta(days=30)
    upcoming = (
        active_qs.filter(billing_date__gte=today, billing_date__lte=upcoming_until)
        .order_by('billing_date')[:10]
    )

    return JsonResponse(
        {
            'active_count': totals.get('active_count') or 0,
            'canceled_count': totals.get('canceled_count') or 0,
            'active_monthly_total': str(active_monthly_total),
            'by_payment_method': [
                {
                    'payment_method': row['payment_method'],
                    'count': row['count'],
                    'total': str(row['total'] or Decimal('0')),
                }
                for row in by_method
            ],
            'upcoming': [_subscription_to_dict(s) for s in upcoming],
        }
    )


@require_http_methods(['GET'])
def react_app(request: HttpRequest):
    vite_dev_server = getattr(settings, 'VITE_DEV_SERVER', 'http://localhost:5173')
    return render(
        request,
        'react/index.html',
        {
            'vite_dev': bool(settings.DEBUG),
            'vite_dev_server': vite_dev_server,
        },
    )
