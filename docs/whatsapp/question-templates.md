# WhatsApp questions with reply buttons — setup

The code is ready. These are the steps only the owner can do (MSG91 + server settings).

## 1. Create 4 templates in MSG91

MSG91 → WhatsApp → Templates → **Create template**. For each one:
- **Category:** Utility
- **Language:** English
- **Header:** none
- **Buttons:** **Quick reply**, type the two button texts exactly as shown.

### 1) `youmart_cod_confirm`
Body:
```
Hi {{1}}, thank you for your YouMart order {{2}} of Rs {{3}} (Cash on Delivery). Please confirm it so we can pack and send it to you.
```
Samples: `Ravi`, `YM-261214-1000`, `499`
Quick reply buttons: `Confirm order`, `Cancel order`

### 2) `youmart_ready_to_ship`
Body:
```
Hi {{1}}, your YouMart order {{2}} is packed and ready to ship. Please confirm you would like it delivered.
```
Samples: `Ravi`, `YM-261214-1000`
Quick reply buttons: `Deliver this order`, `Cancel order`

### 3) `youmart_delivery_missed`
Body:
```
Hi {{1}}, we tried to deliver your YouMart order {{2}} but could not reach you. What would you like us to do?
```
Samples: `Ravi`, `YM-261214-1000`
Quick reply buttons: `Deliver tomorrow`, `Cancel order`

### 4) `youmart_order_feedback`
Body:
```
Hi {{1}}, your YouMart order {{2}} was delivered. How was your experience with us?
```
Samples: `Ravi`, `YM-261214-1000`
Quick reply buttons: `Loved it`, `Had a problem`

Until a template is approved and its name is set on the server, that question is simply not sent.
A Cash on Delivery order then still gets the normal "order placed" message.

## 2. Server settings (`/opt/youmart/.env`)

Add these lines. Make the key with `openssl rand -hex 20` and keep it private:
```
MSG91_WHATSAPP_COD_CONFIRM_TEMPLATE=youmart_cod_confirm
MSG91_WHATSAPP_READY_TO_SHIP_TEMPLATE=youmart_ready_to_ship
MSG91_WHATSAPP_DELIVERY_FAILED_TEMPLATE=youmart_delivery_missed
MSG91_WHATSAPP_ORDER_FEEDBACK_TEMPLATE=youmart_order_feedback
WHATSAPP_WEBHOOK_KEY=<the key you made>
```
Then restart the notification service:
`sudo docker compose -f docker-compose.prod.yml --env-file .env up -d notification`

## 3. Tell MSG91 where to send the button taps

MSG91 → WhatsApp → your number → **Webhook** (inbound / incoming messages) → URL:
```
https://youmart.in/api/support/whatsapp-webhook?key=<the same key>
```

## 4. Test

1. Place a Cash on Delivery order on youmart.in with your own number.
2. Tap **Confirm order** in WhatsApp.
3. You should get "✅ Thank you! Your order … is confirmed".
4. In admin, the order shows **✓ Confirmed on WhatsApp**.

## What each button does

| Question | Button | What happens |
|---|---|---|
| COD confirm / Ready to ship | Confirm order / Deliver this order | Order marked "Confirmed on WhatsApp" (admin sees it), thank-you reply |
| any order question | Cancel order | COD: cancelled at once (cancellation WhatsApp goes out). Paid: cancel request for admin. Already shipped: "can't be changed now" |
| Delivery missed (admin button "Delivery failed · ask customer") | Deliver tomorrow | Note on the order for the admin, reply "we'll try again tomorrow" |
| Feedback (2 h after delivery) | Loved it | Thank-you reply with a link to rate the products |
| Feedback | Had a problem | Help request opened for the support team, reply with its number |
