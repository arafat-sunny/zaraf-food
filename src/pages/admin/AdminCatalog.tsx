import React, { useState } from 'react';
import { Copy, Download, Edit2, Plus, Trash2, Upload } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import {
  adminAdjustInventory,
  adminDeleteProduct,
  adminUpsertProduct,
  makeSafeId,
} from '../../services/firestoreService';
import type { Category, InventoryMovement, Product, ProductVariation } from '../../types/ecommerce';
import { formatBDT, formatDhakaDateTime, slugify } from '../../utils/bangladesh';

interface Props {
  mode: 'products' | 'categories' | 'inventory';
  products: Product[];
  categories: Category[];
  movements: InventoryMovement[];
  actor: { uid: string; email: string };
  onReload: () => Promise<void>;
  pushToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}

export const AdminCatalog: React.FC<Props> = ({
  mode,
  products,
  categories,
  movements,
  actor,
  onReload,
  pushToast,
}) => {
  const [search, setSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Inventory adjustment modal state
  const [adjProd, setAdjProd] = useState<Product | null>(null);
  const [adjType, setAdjType] = useState<InventoryMovement['type']>('stock_in');
  const [adjQty, setAdjQty] = useState(10);
  const [adjReason, setAdjReason] = useState('');

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name || !editingProduct.sku || !editingProduct.categoryId) {
      pushToast('error', 'Name, SKU, and Category are required.');
      return;
    }
    const cat = categories.find((c) => c.id === editingProduct.categoryId);
    const cleanPayload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> = {
      name: editingProduct.name.trim(),
      nameBn: editingProduct.nameBn || '',
      slug: editingProduct.slug || slugify(editingProduct.name),
      sku: editingProduct.sku.trim(),
      categoryId: editingProduct.categoryId,
      categoryName: cat?.name || editingProduct.categoryName || 'Organic',
      brand: editingProduct.brand || 'ZARAF FOOD',
      productType: editingProduct.productType || 'Organic Food',
      regularPrice: Number(editingProduct.regularPrice || 0),
      salePrice: editingProduct.salePrice ? Number(editingProduct.salePrice) : Number(editingProduct.regularPrice || 0),
      costPrice: Number(editingProduct.costPrice || 0),
      stock: Number(editingProduct.stock || 0),
      lowStockThreshold: Number(editingProduct.lowStockThreshold || 10),
      weightGrams: Number(editingProduct.weightGrams || 500),
      images: (editingProduct.images || []).filter(Boolean),
      variations: editingProduct.variations || [],
      shortDescription: editingProduct.shortDescription || '',
      description: editingProduct.description || '',
      ingredients: editingProduct.ingredients || '',
      nutritionalInfo: editingProduct.nutritionalInfo || '',
      storageInstructions: editingProduct.storageInstructions || '',
      originInfo: editingProduct.originInfo || '',
      packagingInfo: editingProduct.packagingInfo || '',
      deliveryNote: editingProduct.deliveryNote || '',
      featured: Boolean(editingProduct.featured),
      isNewArrival: Boolean(editingProduct.isNewArrival),
      isBestSeller: Boolean(editingProduct.isBestSeller),
      published: editingProduct.published !== false,
      archived: Boolean(editingProduct.archived),
      seoTitle: editingProduct.seoTitle || '',
      seoDescription: editingProduct.seoDescription || '',
      keywords: editingProduct.keywords || [],
    };
    try {
      await adminUpsertProduct(cleanPayload, editingProduct.id, actor);
      setEditingProduct(null);
      await onReload();
      pushToast('success', 'Product saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type)) {
      pushToast('error', 'Only PNG, JPG, WebP, or AVIF images are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast('error', 'Image must be smaller than 5MB.');
      return;
    }
    setUploadingImg(true);
    try {
      const storageRef = ref(storage, `products/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '')}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setEditingProduct((prev) =>
        prev ? { ...prev, images: [...(prev.images || []), url] } : prev
      );
      pushToast('success', 'Image uploaded to Firebase Storage.');
    } catch {
      pushToast('error', 'Storage upload unavailable. You can paste a direct image path/URL below.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleExportCsv = () => {
    const header = 'id,name,nameBn,sku,categoryId,regularPrice,salePrice,costPrice,stock,published\n';
    const rows = products
      .map(
        (p) =>
          `"${p.id}","${p.name.replace(/"/g, '""')}","${(p.nameBn || '').replace(/"/g, '""')}","${p.sku}","${p.categoryId}",${p.regularPrice},${p.salePrice ?? p.regularPrice},${p.costPrice ?? 0},${p.stock},${p.published}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zaraf-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
    let count = 0;
    for (const line of lines) {
      const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (cols.length >= 9) {
        const [, name, nameBn, sku, categoryId, regularPrice, salePrice, costPrice, stock, published] = cols;
        if (!name || !sku) continue;
        await adminUpsertProduct(
          {
            name,
            nameBn,
            slug: slugify(name),
            sku,
            categoryId: categoryId || categories[0]?.id || 'cat_honey',
            regularPrice: Number(regularPrice) || 0,
            salePrice: Number(salePrice) || Number(regularPrice) || 0,
            costPrice: Number(costPrice) || 0,
            stock: Number(stock) || 0,
            images: [],
            published: published !== 'false',
            archived: false,
          },
          undefined,
          actor
        );
        count += 1;
      }
    }
    await onReload();
    pushToast('success', `Imported ${count} products from CSV.`);
  };

  if (mode === 'categories') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#202820]">Categories ({categories.length})</h2>
          <button
            type="button"
            onClick={() =>
              setEditingCategory({ name: '', nameBn: '', slug: '', sortOrder: categories.length + 1, enabled: true })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category</span>
          </button>
        </div>

        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                <th className="p-3">Order</th>
                <th className="p-3">Name</th>
                <th className="p-3">Bengali Name</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {categories
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((c) => (
                  <tr key={c.id} className="hover:bg-[#FFFDF5]">
                    <td className="p-3 font-mono-num">{c.sortOrder}</td>
                    <td className="p-3 font-semibold text-[#202820]">{c.name}</td>
                    <td className="p-3 font-bengali">{c.nameBn || '—'}</td>
                    <td className="p-3 font-mono-num text-[#697568]">{c.slug}</td>
                    <td className="p-3">{c.enabled ? 'Enabled' : 'Hidden'}</td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingCategory(c)}
                        className="p-1.5 text-[#097308] hover:bg-[#EEF5E9] rounded"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'categories', c.id));
                          await onReload();
                          pushToast('info', 'Category deleted.');
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {editingCategory && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const id = editingCategory.id || makeSafeId('cat');
                const payload = {
                  name: editingCategory.name || '',
                  nameBn: editingCategory.nameBn || '',
                  slug: editingCategory.slug || slugify(editingCategory.name || ''),
                  description: editingCategory.description || '',
                  imageUrl: editingCategory.imageUrl || '',
                  parentId: editingCategory.parentId || '',
                  sortOrder: Number(editingCategory.sortOrder || 1),
                  enabled: editingCategory.enabled !== false,
                  updatedAt: serverTimestamp(),
                };
                if (editingCategory.id) {
                  await updateDoc(doc(db, 'categories', id), payload);
                } else {
                  await setDoc(doc(db, 'categories', id), { ...payload, createdAt: serverTimestamp() });
                }
                setEditingCategory(null);
                await onReload();
                pushToast('success', 'Category saved.');
              }}
              className="bg-white rounded-2xl border border-[#E6E9DF] max-w-md w-full p-6 space-y-3"
            >
              <h3 className="font-semibold text-base text-[#202820]">
                {editingCategory.id ? 'Edit Category' : 'Create Category'}
              </h3>
              <input
                required
                value={editingCategory.name || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                placeholder="Category Name"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={editingCategory.nameBn || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, nameBn: e.target.value })}
                placeholder="Bengali Name"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={editingCategory.slug || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value })}
                placeholder="URL Slug (auto if blank)"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={editingCategory.imageUrl || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, imageUrl: e.target.value })}
                placeholder="Image URL (/assets/aistudio/...)"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  value={editingCategory.sortOrder ?? 1}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) })
                  }
                  placeholder="Sort Order"
                  className="px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={editingCategory.enabled !== false}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, enabled: e.target.checked })
                    }
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 text-xs border border-[#E6E9DF] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#097308] text-white rounded-lg"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'inventory') {
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-semibold text-[#202820]">Inventory & Stock Movements</h2>
        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                <th className="p-3">Product</th>
                <th className="p-3">SKU</th>
                <th className="p-3 text-right">Stock</th>
                <th className="p-3 text-right">Threshold</th>
                <th className="p-3 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-medium text-[#202820]">{p.name}</td>
                  <td className="p-3 font-mono-num text-[#697568]">{p.sku}</td>
                  <td className="p-3 text-right font-mono-num font-bold">{p.stock}</td>
                  <td className="p-3 text-right font-mono-num text-[#697568]">
                    {p.lowStockThreshold ?? 10}
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjProd(p);
                        setAdjType('stock_in');
                        setAdjQty(10);
                        setAdjReason('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold"
                    >
                      Adjust Stock
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#202820] mb-3">Stock Movement History</h3>
          {movements.length === 0 ? (
            <p className="text-xs text-[#697568]">No stock adjustments logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {movements.map((m) => (
                <div key={m.id} className="flex items-center justify-between border-b border-[#E6E9DF]/60 pb-2">
                  <div>
                    <span className="font-semibold text-[#202820]">{m.productName}</span>
                    <span className="text-[#697568]">
                      {' '}
                      · {m.type} ({m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}) · {m.reason}
                    </span>
                  </div>
                  <span className="text-[#697568]">{formatDhakaDateTime(m.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {adjProd && (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const signedDelta =
                  adjType === 'stock_in' || adjType === 'order_restore'
                    ? Math.abs(adjQty)
                    : -Math.abs(adjQty);
                await adminAdjustInventory({
                  productId: adjProd.id,
                  productName: adjProd.name,
                  sku: adjProd.sku,
                  type: adjType,
                  delta: signedDelta,
                  reason: adjReason || 'Manual inventory update',
                  actor,
                });
                setAdjProd(null);
                await onReload();
                pushToast('success', 'Inventory adjusted.');
              }}
              className="bg-white rounded-2xl border border-[#E6E9DF] max-w-md w-full p-6 space-y-3"
            >
              <h3 className="font-semibold text-base">Adjust Stock — {adjProd.name}</h3>
              <select
                value={adjType}
                onChange={(e) => setAdjType(e.target.value as InventoryMovement['type'])}
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="stock_in">Stock In (+)</option>
                <option value="stock_out">Stock Out (-)</option>
                <option value="damaged">Damaged Stock (-)</option>
                <option value="adjustment">Audit Adjustment (-)</option>
              </select>
              <input
                type="number"
                min={1}
                required
                value={adjQty}
                onChange={(e) => setAdjQty(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Reason (e.g. New harvest batch received)"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAdjProd(null)} className="px-4 py-2 text-xs border rounded-lg">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#097308] text-white rounded-lg">
                  Apply
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Products Mode
  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products or SKU..."
          className="px-3.5 py-2 text-xs bg-white border border-[#E6E9DF] rounded-xl w-64"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E9DF] bg-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E9DF] bg-white text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportCsv(f);
              }}
            />
          </label>
          <button
            type="button"
            onClick={() =>
              setEditingProduct({
                name: '',
                nameBn: '',
                sku: `ZF-${Date.now().toString().slice(-4)}`,
                categoryId: categories[0]?.id || 'cat_honey',
                regularPrice: 500,
                salePrice: 450,
                costPrice: 320,
                stock: 20,
                lowStockThreshold: 8,
                weightGrams: 500,
                images: ['/assets/aistudio/image_1a4c7eba.png'],
                variations: [
                  { id: 'v_500g', label: '500g', sku: `ZF-500-${Date.now().toString().slice(-3)}`, regularPrice: 500, salePrice: 450, stock: 20, weightGrams: 500 },
                ],
                published: true,
                archived: false,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
              <th className="p-3">Product</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Category</th>
              <th className="p-3 text-right">Price</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E9DF]/60">
            {filteredProducts.map((p) => (
              <tr key={p.id} className="hover:bg-[#FFFDF5]">
                <td className="p-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className="w-9 h-9 rounded-lg object-cover bg-[#F5F0E4]"
                    />
                    <div>
                      <p className="font-semibold text-[#202820]">{p.name}</p>
                      {p.nameBn && <p className="font-bengali text-[11px] text-[#697568]">{p.nameBn}</p>}
                    </div>
                  </div>
                </td>
                <td className="p-3 font-mono-num text-[#697568]">{p.sku}</td>
                <td className="p-3">{p.categoryName || p.categoryId}</td>
                <td className="p-3 text-right tabular-nums font-semibold">
                  {formatBDT(p.salePrice ?? p.regularPrice)}
                </td>
                <td className="p-3 text-right font-mono-num">{p.stock}</td>
                <td className="p-3">
                  {p.archived ? 'Archived' : p.published ? 'Published' : 'Draft'}
                </td>
                <td className="p-3 text-right space-x-1 whitespace-nowrap">
                  <button
                    type="button"
                    title="Edit"
                    onClick={() => setEditingProduct(p)}
                    className="p-1.5 text-[#097308] hover:bg-[#EEF5E9] rounded"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate"
                    onClick={async () => {
                      const { id: _old, createdAt: _c, updatedAt: _u, ...rest } = p;
                      await adminUpsertProduct(
                        { ...rest, name: `${p.name} (Copy)`, slug: `${p.slug}-copy`, sku: `${p.sku}-C`, published: false },
                        undefined,
                        actor
                      );
                      await onReload();
                      pushToast('success', 'Product duplicated as draft.');
                    }}
                    className="p-1.5 text-[#697568] hover:bg-[#F5F0E4] rounded"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={async () => {
                      await adminDeleteProduct(p.id, actor);
                      await onReload();
                      pushToast('info', 'Product deleted.');
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Modal Editor */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl border border-[#E6E9DF] max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E9DF]">
              <h3 className="font-display text-xl font-bold text-[#202820]">
                {editingProduct.id ? 'Edit Product' : 'Create Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="text-xs text-[#697568] hover:text-[#202820]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Product Name *</label>
                <input
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Bengali Name</label>
                <input
                  value={editingProduct.nameBn || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, nameBn: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SKU *</label>
                <input
                  required
                  value={editingProduct.sku || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category *</label>
                <select
                  value={editingProduct.categoryId || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Regular Price (BDT)</label>
                <input
                  type="number"
                  required
                  value={editingProduct.regularPrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, regularPrice: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Sale Price (BDT)</label>
                <input
                  type="number"
                  value={editingProduct.salePrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, salePrice: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Purchase Cost Price (BDT)</label>
                <input
                  type="number"
                  value={editingProduct.costPrice ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, costPrice: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Base Stock Quantity</label>
                <input
                  type="number"
                  required
                  value={editingProduct.stock ?? 0}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold">Product Images (URLs or Upload)</label>
                <label className="px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold cursor-pointer">
                  {uploadingImg ? 'Uploading...' : 'Upload to Firebase Storage'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImageUpload(f);
                    }}
                  />
                </label>
              </div>
              <input
                value={(editingProduct.images || []).join(', ')}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    images: e.target.value.split(',').map((s) => s.trim()),
                  })
                }
                placeholder="Comma-separated image URLs"
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>

            {/* Variations Editor */}
            <div className="space-y-2 text-xs border-t border-[#E6E9DF] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Weight / Size Variations</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextVar: ProductVariation = {
                      id: makeSafeId('var'),
                      label: '250g',
                      sku: `${editingProduct.sku || 'ZF'}-250`,
                      regularPrice: Number(editingProduct.regularPrice || 0),
                      salePrice: Number(editingProduct.salePrice || 0),
                      stock: 15,
                      weightGrams: 250,
                    };
                    setEditingProduct({
                      ...editingProduct,
                      variations: [...(editingProduct.variations || []), nextVar],
                    });
                  }}
                  className="text-[#097308] font-semibold hover:underline"
                >
                  + Add Variation
                </button>
              </div>
              {(editingProduct.variations || []).map((v, idx) => (
                <div key={v.id} className="grid grid-cols-5 gap-2 items-center">
                  <input
                    value={v.label}
                    onChange={(e) => {
                      const vars = [...(editingProduct.variations || [])];
                      vars[idx] = { ...v, label: e.target.value };
                      setEditingProduct({ ...editingProduct, variations: vars });
                    }}
                    placeholder="Label (500g)"
                    className="px-2 py-1.5 border border-[#E6E9DF] rounded"
                  />
                  <input
                    value={v.sku}
                    onChange={(e) => {
                      const vars = [...(editingProduct.variations || [])];
                      vars[idx] = { ...v, sku: e.target.value };
                      setEditingProduct({ ...editingProduct, variations: vars });
                    }}
                    placeholder="SKU"
                    className="px-2 py-1.5 border border-[#E6E9DF] rounded"
                  />
                  <input
                    type="number"
                    value={v.salePrice ?? v.regularPrice}
                    onChange={(e) => {
                      const vars = [...(editingProduct.variations || [])];
                      vars[idx] = { ...v, salePrice: Number(e.target.value), regularPrice: Number(e.target.value) };
                      setEditingProduct({ ...editingProduct, variations: vars });
                    }}
                    placeholder="Price"
                    className="px-2 py-1.5 border border-[#E6E9DF] rounded"
                  />
                  <input
                    type="number"
                    value={v.stock}
                    onChange={(e) => {
                      const vars = [...(editingProduct.variations || [])];
                      vars[idx] = { ...v, stock: Number(e.target.value) };
                      setEditingProduct({ ...editingProduct, variations: vars });
                    }}
                    placeholder="Stock"
                    className="px-2 py-1.5 border border-[#E6E9DF] rounded"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const vars = (editingProduct.variations || []).filter((_, k) => k !== idx);
                      setEditingProduct({ ...editingProduct, variations: vars });
                    }}
                    className="text-red-600 text-xs"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <textarea
                rows={2}
                value={editingProduct.shortDescription || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                }
                placeholder="Short description"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <textarea
                rows={2}
                value={editingProduct.ingredients || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, ingredients: e.target.value })
                }
                placeholder="Verified Ingredients"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <textarea
                rows={3}
                value={editingProduct.description || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, description: e.target.value })
                }
                placeholder="Full description"
                className="sm:col-span-2 px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={editingProduct.storageInstructions || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, storageInstructions: e.target.value })
                }
                placeholder="Storage instructions"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={editingProduct.originInfo || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, originInfo: e.target.value })
                }
                placeholder="Verified Origin (optional)"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs pt-2">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editingProduct.published !== false}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, published: e.target.checked })
                  }
                />
                <span>Published</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.featured)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, featured: e.target.checked })
                  }
                />
                <span>Featured</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.isBestSeller)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isBestSeller: e.target.checked })
                  }
                />
                <span>Best Seller</span>
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.archived)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, archived: e.target.checked })
                  }
                />
                <span>Archived</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E6E9DF]">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold bg-[#097308] text-white rounded-lg"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
