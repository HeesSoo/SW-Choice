import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { Sale } from "@/models/Sale";
import { Product } from "@/models/Product";
import { Client } from "@/models/Client";

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const name = searchParams.get("name");
    const brand = searchParams.get("brand");

    // 필터 조건 구성
    const filter: any = {};

    if (startDate && endDate) {
      filter.saleDate = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.saleDate = { $gte: startDate };
    } else if (endDate) {
      filter.saleDate = { $lte: endDate };
    }

    if (name) {
      filter.name = { $regex: name, $options: "i" }; // 대소문자 구분 없이 검색
    }

    // brand filter removed - brand is only in Product model now

    const sales = await Sale.find(filter).sort({ saleDate: -1 });
    return NextResponse.json(sales);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch sales" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const sale = await Sale.create(body);
    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create sale" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();

    // 배열인지 확인
    if (Array.isArray(body)) {
      const results = {
        created: [] as any[],
        updated: [] as any[],
        errors: [] as any[],
      };

      for (const item of body) {
        try {
          const setQuantity = item.setQuantity || 1; // 기본값 1
          let product = null;
          let client = null;
          let itemWithIds = item;

          // clientName으로 Client 찾거나 생성
          if (item.clientName) {
            client = await Client.findOne({ name: item.clientName });

            if (!client) {
              // Client가 없으면 생성
              client = await Client.create({
                name: item.clientName,
              });
            }

            itemWithIds = { ...itemWithIds, clientId: client._id };
          }

          // setQuantity가 0이 아니면 재고 관리
          if (setQuantity > 0) {
            // name으로 Product 찾기 (brand는 Sale에 없으므로 name만으로 찾음)
            product = await Product.findOne({ name: item.name });

            if (!product) {
              // Product가 없으면 기본 브랜드로 생성 (cm)
              product = await Product.create({
                name: item.name,
                brand: "cm", // 기본 브랜드
                stock: 0,
                purchasePrice: 0,
                salePrice: item.unitPrice || 0,
              });
            }

            // productId 설정
            itemWithIds = { ...itemWithIds, productId: product._id };
          }

          if (item._id) {
            // 업데이트 - 매출 수정 시 재고는 변경하지 않음 (최초 생성 시에만 재고 차감)
            const { _id, ...updateData } = itemWithIds;
            const updated = await Sale.findByIdAndUpdate(_id, updateData, { new: true });
            results.updated.push(updated);
          } else {
            // 생성 - 판매 수량만큼 재고 감소
            const created = await Sale.create(itemWithIds);

            // Product 재고 감소 (setQuantity > 0일 때만)
            if (product && setQuantity > 0) {
              const stockDecrease = (itemWithIds.quantity || 0) * setQuantity;
              await Product.findByIdAndUpdate(product._id, { $inc: { stock: -stockDecrease } });
            }

            results.created.push(created);
          }
        } catch (error: any) {
          results.errors.push({ item, error: error.message });
        }
      }

      return NextResponse.json(results);
    } else {
      // 단일 항목 처리
      const { _id, ...updateData } = body;

      if (_id) {
        // 업데이트 - 매출 수정 시 재고는 변경하지 않음 (최초 생성 시에만 재고 차감)
        const sale = await Sale.findByIdAndUpdate(_id, updateData, { new: true });
        return NextResponse.json(sale);
      } else {
        // 생성 - 판매 수량만큼 재고 감소
        const created = await Sale.create(body);

        if (body.productId && body.quantity && (body.setQuantity || 1) > 0) {
          const stockDecrease = body.quantity * (body.setQuantity || 1);
          await Product.findByIdAndUpdate(body.productId, { $inc: { stock: -stockDecrease } });
        }

        return NextResponse.json(created, { status: 201 });
      }
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to update sale" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    // 매출 삭제 시 재고는 복원하지 않음 (판매는 영구적인 재고 차감)
    await Sale.findByIdAndDelete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete sale" }, { status: 500 });
  }
}
