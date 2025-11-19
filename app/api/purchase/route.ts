import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { Purchase } from "@/models/Purchase";
import { Product } from "@/models/Product";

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
      filter.purchaseDate = { $gte: startDate, $lte: endDate };
    } else if (startDate) {
      filter.purchaseDate = { $gte: startDate };
    } else if (endDate) {
      filter.purchaseDate = { $lte: endDate };
    }

    if (name) {
      filter.name = { $regex: name, $options: "i" }; // 대소문자 구분 없이 검색
    }

    if (brand) {
      filter.brand = brand;
    }

    const purchases = await Purchase.find(filter).sort({ purchaseDate: -1 });
    return NextResponse.json(purchases);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch purchases" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const purchase = await Purchase.create(body);
    return NextResponse.json(purchase, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create purchase" }, { status: 500 });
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
          // name과 brand로 Product 찾거나 생성
          let product = await Product.findOne({ name: item.name, brand: item.brand });

          if (!product) {
            // Product가 없으면 생성
            product = await Product.create({
              name: item.name,
              brand: item.brand,
              stock: 0,
              purchasePrice: item.unitPrice || 0,
              salePrice: 0,
            });
          }

          // productId 설정
          const itemWithProductId = { ...item, productId: product._id };

          if (item._id) {
            // 업데이트 - 매입 수정 시 재고는 변경하지 않음 (최초 생성 시에만 재고 증가)
            const { _id, ...updateData } = itemWithProductId;
            const updated = await Purchase.findByIdAndUpdate(_id, updateData, { new: true });
            results.updated.push(updated);
          } else {
            // 생성 - 매입 수량만큼 재고 증가
            const created = await Purchase.create(itemWithProductId);

            // Product 재고 증가
            if (itemWithProductId.quantity) {
              await Product.findByIdAndUpdate(
                product._id,
                { $inc: { stock: itemWithProductId.quantity } }
              );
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
        // 업데이트 - 매입 수정 시 재고는 변경하지 않음 (최초 생성 시에만 재고 증가)
        const purchase = await Purchase.findByIdAndUpdate(_id, updateData, { new: true });
        return NextResponse.json(purchase);
      } else {
        // 생성 - 매입 수량만큼 재고 증가
        const created = await Purchase.create(body);

        if (body.productId && body.quantity) {
          await Product.findByIdAndUpdate(
            body.productId,
            { $inc: { stock: body.quantity } }
          );
        }

        return NextResponse.json(created, { status: 201 });
      }
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to update purchase" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    // 매입 삭제 시 재고는 복원하지 않음 (매입은 영구적인 재고 증가)
    await Purchase.findByIdAndDelete(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete purchase" }, { status: 500 });
  }
}
