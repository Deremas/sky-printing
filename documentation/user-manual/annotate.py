from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "screenshots" / "annotated"
ORANGE = (214, 90, 18)
BLUE = (28, 78, 140)

MARKS = {
    "01-getting-started/login-screen.png": [(1, 400, 448, ""), (2, 400, 522, ""), (3, 400, 598, "")],
    "01-getting-started/dashboard.png": [(1, 292, 188, "Open a queue")],
    "01-getting-started/sidebar-customer-service.png": [(1, 42, 248, "")],
    "03-customer-service/lead-list.png": [(1, 1248, 148, "New Lead")],
    "03-customer-service/create-lead-filled.png": [(1, 278, 252, ""), (2, 278, 478, ""), (3, 1188, 748, "")],
    "03-customer-service/lead-convert-action.png": [(1, 1125, 148, "Convert to Order")],
    "03-customer-service/order-create-services.png": [(1, 292, 430, "Services"), (2, 292, 700, "Design")],
    "03-customer-service/order-confirmed.png": [(1, 292, 248, "Next action")],
    "04-finance/advance-payment-first.png": [(1, 278, 318, ""), (2, 848, 548, ""), (3, 1188, 848, "")],
    "05-design/design-version-upload.png": [(1, 292, 250, "Artwork file"), (2, 1188, 368, "Submit")],
    "05-design/design-review.png": [(1, 292, 520, "Decision")],
    "06-production/production-material-issue.png": [(1, 292, 250, "Job and item"), (2, 1188, 500, "Issue")],
    "06-production/material-reconciliation.png": [(1, 278, 268, ""), (2, 1120, 438, "")],
    "07-store/store-receipt.png": [(1, 278, 448, ""), (2, 1120, 568, "")],
    "07-store/pickup-blocked-ready-unpaid.png": [(1, 278, 248, "")],
    "07-store/confirm-pickup.png": [(1, 278, 378, ""), (2, 1120, 468, "")],
    "08-purchases/purchase-create-filled.png": [(1, 278, 268, ""), (2, 278, 468, ""), (3, 1188, 748, "")],
    "09-stock/bin-card-a4.png": [(1, 292, 300, "Balances"), (2, 292, 470, "Movements")],
    "13-complete-workflow/completed-order-detail.png": [(1, 292, 220, "Completed")],
    "13-complete-workflow/bin-card.png": [(1, 292, 300, "Closing 910")],
}


def font(size):
    for candidate in [ROOT / "fonts" / "Lexend.ttf", Path(r"C:\Windows\Fonts\calibri.ttf"), Path(r"C:\Windows\Fonts\arial.ttf")]:
        if candidate.exists():
            try:
                return ImageFont.truetype(str(candidate), size)
            except OSError:
                continue
    return ImageFont.load_default()


def annotate(rel, marks):
    source = SHOTS / rel
    if not source.exists():
        print("missing", rel)
        return
    image = Image.open(source).convert("RGBA")
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    label_font = font(18)
    for number, x, y, text in marks:
        x = min(max(28, x), image.width - 28)
        y = min(max(28, y), image.height - 28)
        draw.ellipse((x - 15, y - 15, x + 15, y + 15), fill=ORANGE + (235,), outline=(255, 255, 255, 255), width=2)
        draw.text((x - 5, y - 10), str(number), fill=(255, 255, 255, 255), font=label_font)
    result = Image.alpha_composite(image, overlay).convert("RGB")
    target = OUT / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    result.save(target, quality=92)
    print("annotated", rel)


def workflow():
    image = Image.new("RGB", (1400, 780), "white")
    draw = ImageDraw.Draw(image)
    title = font(28)
    body = font(18)
    draw.text((40, 24), "Customer order workflow", fill=BLUE, font=title)
    steps = [
        "Customer inquiry or direct order",
        "Customer Service",
        "Advance payment",
        "Design Room if required",
        "Design approval",
        "Production",
        "Store receipt",
        "Customer follow-up",
        "Final payment",
        "Pickup or delivery",
        "Completed order",
    ]
    y = 80
    for index, step in enumerate(steps, start=1):
        draw.rounded_rectangle((80, y, 620, y + 42), radius=8, outline=ORANGE, width=2)
        draw.text((100, y + 10), f"{index}. {step}", fill=(30, 30, 30), font=body)
        if index < len(steps):
            draw.line((350, y + 42, 350, y + 58), fill=ORANGE, width=2)
        y += 58
    draw.text((720, 80), "Supporting stock workflow", fill=BLUE, font=title)
    stock = ["Supplier", "Purchase", "Stock receipt", "Available stock", "Production issue", "Consumption, wastage and returns"]
    y = 140
    for index, step in enumerate(stock, start=1):
        draw.rounded_rectangle((720, y, 1320, y + 42), radius=8, outline=BLUE, width=2)
        draw.text((740, y + 10), f"{index}. {step}", fill=(30, 30, 30), font=body)
        y += 70
    draw.text((720, 580), "The customer order remains the central record.", fill=(40, 40, 40), font=body)
    draw.text((720, 620), "Production connects both workflows.", fill=(40, 40, 40), font=body)
    target = SHOTS / "annotated" / "workflow-diagram.png"
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target)
    print("workflow diagram")


if __name__ == "__main__":
    for rel, marks in MARKS.items():
        annotate(rel, marks)
    workflow()
