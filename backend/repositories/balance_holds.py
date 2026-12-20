"""按业务订单计算余额占用，避免重复计入支付单。"""

HELD_SQL = '''SELECT
    COALESCE((SELECT SUM(amount_cents) FROM reservation_order
        WHERE user_id=%s AND status='pending' AND pay_method='balance' AND expires_at>COALESCE(%s,NOW()) AND id<>%s),0)
    + COALESCE((SELECT SUM(total_amount_cents) FROM shop_order
        WHERE user_id=%s AND status='pending' AND pay_method='balance' AND expires_at>COALESCE(%s,NOW()) AND id<>%s),0) AS held'''


async def held_balance(cursor, user_id, *, reservation_order_id=0, shop_order_id=0, now=None):
    # 调用方已锁定用户。合并付款沿用验单时间，避免跨秒后漏计本组占用。
    await cursor.execute(HELD_SQL, (user_id, now, reservation_order_id, user_id, now, shop_order_id))
    return int((await cursor.fetchone())['held'])
