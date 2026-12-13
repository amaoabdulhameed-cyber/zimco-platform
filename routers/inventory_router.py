from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from datetime import datetime
from sqlalchemy.orm import Session

from database import get_db, atomic_transaction
from models import StockItem, StockTransaction, SavingsBalance, AuditLog

router = APIRouter(prefix="/api/stock", tags=["Stock & Inventory"])


class StockItemPayload(BaseModel):
    id: Optional[str] = None
    name: str
    category: str = "Other Goods"
    imageUrl: Optional[str] = None
    buyingUnit: str = "carton"
    unitsPerBuyingUnit: int = Field(default=1, ge=1)
    sellingUnit: str = "pack"
    quantityBoughtInBuyingUnits: int = Field(default=0, ge=0)
    quantityBought: Optional[int] = None
    quantitySold: int = Field(default=0, ge=0)
    buyingPrice: Decimal = Field(default=Decimal("0.00"), ge=0)
    sellingPrice: Decimal = Field(default=Decimal("0.00"), ge=0)
    lowStockThreshold: int = Field(default=10, ge=0)


class StockItemUpdatePayload(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    imageUrl: Optional[str] = None
    buyingUnit: Optional[str] = None
    unitsPerBuyingUnit: Optional[int] = Field(None, ge=1)
    sellingUnit: Optional[str] = None
    quantityBoughtInBuyingUnits: Optional[int] = Field(None, ge=0)
    quantityBought: Optional[int] = Field(None, ge=0)
    buyingPrice: Optional[Decimal] = Field(None, ge=0)
    sellingPrice: Optional[Decimal] = Field(None, ge=0)
    lowStockThreshold: Optional[int] = Field(None, ge=0)


class StockArrivalPayload(BaseModel):
    additionalBuyingUnits: int = Field(..., gt=0)


class StockSalePayload(BaseModel):
    unitsSoldInSellingUnits: int = Field(..., gt=0)
    memberId: Optional[str] = None


def to_frontend_stock_dict(item: StockItem) -> dict:
    remaining = max(0, item.quantity_bought - item.quantity_sold)
    return {
        "id": item.id,
        "name": item.name,
        "category": item.category,
        "imageUrl": item.image_url,
        "buyingUnit": item.buying_unit,
        "unitsPerBuyingUnit": item.units_per_buying_unit,
        "sellingUnit": item.selling_unit,
        "quantityBoughtInBuyingUnits": item.quantity_bought_in_buying_units,
        "quantityBought": item.quantity_bought,
        "quantitySold": item.quantity_sold,
        "quantityRemaining": remaining,
        "isLowStock": remaining <= item.low_stock_threshold,
        "buyingPrice": float(item.buying_price),
        "sellingPrice": float(item.selling_price),
        "lowStockThreshold": item.low_stock_threshold,
        "createdAt": item.created_at.isoformat() if item.created_at else None,
        "updatedAt": item.updated_at.isoformat() if item.updated_at else None,
    }


@router.get("/items")
def get_all_stock_items(db: Session = Depends(get_db)):
    items = db.query(StockItem).order_by(StockItem.name.asc()).all()
    return [to_frontend_stock_dict(i) for i in items]


@router.post("/items", status_code=status.HTTP_201_CREATED)
def create_stock_item(payload: StockItemPayload, db: Session = Depends(get_db)):
    clean_id = (payload.id or f"STK-{int(datetime.now().timestamp() * 1000)}").strip()
    total_bought = (
        payload.quantityBought
        if payload.quantityBought is not None
        else payload.quantityBoughtInBuyingUnits * payload.unitsPerBuyingUnit
    )

    with atomic_transaction(db):
        existing = db.query(StockItem).filter(StockItem.id == clean_id).first()
        if existing:
            return to_frontend_stock_dict(existing)

        item = StockItem(
            id=clean_id,
            name=payload.name.strip(),
            category=payload.category.strip(),
            image_url=payload.imageUrl,
            buying_unit=payload.buyingUnit.strip(),
            units_per_buying_unit=payload.unitsPerBuyingUnit,
            selling_unit=payload.sellingUnit.strip(),
            quantity_bought_in_buying_units=payload.quantityBoughtInBuyingUnits,
            quantity_bought=total_bought,
            quantity_sold=payload.quantitySold,
            buying_price=payload.buyingPrice,
            selling_price=payload.sellingPrice,
            low_stock_threshold=payload.lowStockThreshold,
        )
        db.add(item)
        db.add(AuditLog(
            action_type="STOCK_CREATE",
            description=f"Created stock item '{item.name}' ({item.id}) with {total_bought} {item.selling_unit}s.",
        ))

    db.refresh(item)
    return to_frontend_stock_dict(item)


@router.patch("/items/{item_id}")
def update_stock_item(item_id: str, payload: StockItemUpdatePayload, db: Session = Depends(get_db)):
    item = db.query(StockItem).filter(StockItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stock item not found.")

    updates = payload.model_dump(exclude_unset=True)
    with atomic_transaction(db):
        if "name" in updates:
            item.name = updates["name"].strip()
        if "category" in updates:
            item.category = updates["category"].strip()
        if "imageUrl" in updates:
            item.image_url = updates["imageUrl"]
        if "buyingUnit" in updates:
            item.buying_unit = updates["buyingUnit"].strip()
        if "sellingUnit" in updates:
            item.selling_unit = updates["sellingUnit"].strip()
        if "unitsPerBuyingUnit" in updates:
            item.units_per_buying_unit = updates["unitsPerBuyingUnit"]
        if "quantityBoughtInBuyingUnits" in updates:
            item.quantity_bought_in_buying_units = updates["quantityBoughtInBuyingUnits"]
            item.quantity_bought = updates["quantityBoughtInBuyingUnits"] * item.units_per_buying_unit
        if "quantityBought" in updates:
            item.quantity_bought = updates["quantityBought"]
        if "buyingPrice" in updates:
            item.buying_price = updates["buyingPrice"]
        if "sellingPrice" in updates:
            item.selling_price = updates["sellingPrice"]
        if "lowStockThreshold" in updates:
            item.low_stock_threshold = updates["lowStockThreshold"]

    db.refresh(item)
    return to_frontend_stock_dict(item)


@router.post("/items/{item_id}/arrival")
def record_stock_arrival(item_id: str, payload: StockArrivalPayload, db: Session = Depends(get_db)):
    item = db.query(StockItem).filter(StockItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stock item not found.")

    added_selling = payload.additionalBuyingUnits * item.units_per_buying_unit
    with atomic_transaction(db):
        item.quantity_bought_in_buying_units += payload.additionalBuyingUnits
        item.quantity_bought += added_selling
        db.add(StockTransaction(
            stock_item_id=item.id,
            transaction_type="RESTOCK",
            quantity_change=added_selling,
            total_value=item.buying_price * Decimal(payload.additionalBuyingUnits),
            notes=f"Restocked +{payload.additionalBuyingUnits} {item.buying_unit}(s)",
            performed_by="SYSTEM",
        ))

    db.refresh(item)
    return to_frontend_stock_dict(item)


@router.post("/items/{item_id}/sale")
def record_commodity_sale(item_id: str, payload: StockSalePayload, db: Session = Depends(get_db)):
    item = db.query(StockItem).filter(StockItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stock item not found.")

    remaining = item.quantity_bought - item.quantity_sold
    if remaining < payload.unitsSoldInSellingUnits:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock for '{item.name}'. Remaining: {remaining} {item.selling_unit}(s).",
        )

    sale_value = item.selling_price * Decimal(payload.unitsSoldInSellingUnits)
    clean_member_id = (payload.memberId or "").strip().upper()

    with atomic_transaction(db):
        item.quantity_sold += payload.unitsSoldInSellingUnits
        if clean_member_id:
            savings = db.query(SavingsBalance).filter(SavingsBalance.member_id == clean_member_id).first()
            if savings is not None:
                savings.commodity_purchase_balance = (savings.commodity_purchase_balance or Decimal("0.00")) - sale_value
        db.add(StockTransaction(
            stock_item_id=item.id,
            member_id=clean_member_id or payload.memberId,
            transaction_type="PURCHASE",
            quantity_change=-payload.unitsSoldInSellingUnits,
            total_value=sale_value,
            notes=f"Sold {payload.unitsSoldInSellingUnits} {item.selling_unit}(s)",
            performed_by="SYSTEM",
        ))

    db.refresh(item)
    return to_frontend_stock_dict(item)


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_stock_item(item_id: str, db: Session = Depends(get_db)):
    item = db.query(StockItem).filter(StockItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stock item not found.")

    with atomic_transaction(db):
        db.delete(item)

@router.get("/transactions")
def list_stock_transactions(limit: int = 50, db: Session = Depends(get_db)):
    """Returns recent PostgreSQL stock arrival (RESTOCK) and commodity sale (PURCHASE) transactions."""
    txs = db.query(StockTransaction).order_by(StockTransaction.created_at.desc()).limit(limit).all()
    items_map = {i.id: i for i in db.query(StockItem).all()}
    result = []
    for t in txs:
        itm = items_map.get(t.stock_item_id)
        result.append({
            "id": t.id,
            "stockItemId": t.stock_item_id,
            "itemName": itm.name if itm else t.stock_item_id,
            "buyingUnit": itm.buying_unit if itm else "unit",
            "sellingUnit": itm.selling_unit if itm else "unit",
            "unitsPerBuyingUnit": itm.units_per_buying_unit if itm else 1,
            "memberId": t.member_id or "OVER-THE-COUNTER",
            "transactionType": t.transaction_type,
            "quantityChange": t.quantity_change,
            "totalValue": float(t.total_value),
            "notes": t.notes or "",
            "performedBy": t.performed_by or "SYSTEM",
            "createdAt": t.created_at.isoformat() if t.created_at else None,
        })
    return result
