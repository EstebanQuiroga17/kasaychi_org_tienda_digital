import { useState, useEffect, useCallback } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import {
  Lock,
  LogOut,
  Package,
  ClipboardCheck,
  Eye,
  CheckCircle2,
  XCircle,
  Truck,
  Plus,
  Trash2,
  RefreshCw,
  AlertCircle,
  Upload,
  X,
  Save,
  Pencil,
} from 'lucide-react';
import {
  archiveAdminProductApi,
  clearAdminToken,
  createAdminProductApi,
  createAdminVariantApi,
  fetchReceiptBlobApi,
  getAdminMeApi,
  getAdminOrderDetailApi,
  getSavedAdminToken,
  listAdminOrdersApi,
  listAdminProductsApi,
  listCategoriesApi,
  loginAdminApi,
  reviewAdminOrderApi,
  saveAdminToken,
  updateAdminProductApi,
  updateAdminVariantApi,
  type AdminOrderDetail,
  type AdminOrderStatus,
  type AdminOrderSummary,
  type AdminUser,
} from '../../services/adminApi';
import { resolveAssetUrl, type ApiCategory, type ApiProduct } from '../../lib/apiClient';
import type { MeasureUnit } from '../../types/store';

const STATUS_META: Record<
  AdminOrderStatus,
  { label: string; className: string }
> = {
  pending_verification: {
    label: 'Pendiente Verificación',
    className: 'bg-amber-50 border-amber-300 text-amber-800',
  },
  confirmed: {
    label: 'Confirmada',
    className: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  },
  rejected: {
    label: 'Rechazada',
    className: 'bg-red-50 border-red-300 text-red-900',
  },
  delivered: {
    label: 'Entregada',
    className: 'bg-institutional-blue border-stone-300 text-white',
  },
};

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface DraftVariant {
  sku: string;
  label: string;
  measureValue: string;
  measureUnit: MeasureUnit;
  price: string;
  stock: string;
}

interface DraftAttribute {
  key: string;
  value: string;
}

export default function AdminDashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Dashboard tabs
  const [activeTab, setActiveTab] = useState<'orders' | 'products'>('orders');
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | AdminOrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderDetail | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{
    url: string;
    contentType: string;
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Products state
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [variantEdits, setVariantEdits] = useState<
    Record<string, { price: string; stock: string }>
  >({});

  // New Product Form
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newAttributes, setNewAttributes] = useState<DraftAttribute[]>([
    { key: 'origen', value: 'Comunidad Kasaychi, Guaranda' },
    { key: 'conservacion', value: 'Refrigeración 4°C a 8°C' },
  ]);
  const [newVariants, setNewVariants] = useState<DraftVariant[]>([
    {
      sku: '',
      label: 'Presentación 500 g',
      measureValue: '500',
      measureUnit: 'g',
      price: '4.50',
      stock: '15',
    },
  ]);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Edit Existing Product Modal State
  const [editingProduct, setEditingProduct] = useState<ApiProduct | null>(null);
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editAttributes, setEditAttributes] = useState<DraftAttribute[]>([]);
  const [updatingProduct, setUpdatingProduct] = useState(false);

  // Add new variant to existing product inside edit modal
  const [addVariantDraft, setAddVariantDraft] = useState<DraftVariant>({
    sku: '',
    label: '',
    measureValue: '500',
    measureUnit: 'g',
    price: '5.00',
    stock: '10',
  });
  const [addingVariant, setAddingVariant] = useState(false);

  // Validar sesión existente al cargar
  useEffect(() => {
    const saved = getSavedAdminToken();
    if (!saved) {
      setAuthLoading(false);
      return;
    }
    getAdminMeApi(saved)
      .then((profile) => {
        setToken(saved);
        setAdmin(profile);
      })
      .catch(() => {
        clearAdminToken();
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const loadOrders = useCallback(
    async (authToken: string, filter: 'all' | AdminOrderStatus) => {
      setOrdersLoading(true);
      setGlobalError(null);
      try {
        const list = await listAdminOrdersApi(
          authToken,
          filter === 'all' ? undefined : filter
        );
        setOrders(list);
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Error cargando pedidos.');
      } finally {
        setOrdersLoading(false);
      }
    },
    []
  );

  const loadProductsAndCategories = useCallback(async (authToken: string) => {
    setProductsLoading(true);
    setGlobalError(null);
    try {
      const [cats, prods] = await Promise.all([
        listCategoriesApi(),
        listAdminProductsApi(authToken),
      ]);
      setCategories(cats);
      if (cats.length > 0) {
        setNewCategoryId((prev) => prev || cats[0].id);
      }
      setProducts(prods);
      const initialEdits: Record<string, { price: string; stock: string }> = {};
      for (const p of prods) {
        for (const v of p.variants) {
          initialEdits[v.id] = {
            price: String(v.price),
            stock: String(v.stock),
          };
        }
      }
      setVariantEdits(initialEdits);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error cargando productos.'
      );
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    if (activeTab === 'orders') {
      loadOrders(token, statusFilter);
    } else {
      loadProductsAndCategories(token);
    }
  }, [token, activeTab, statusFilter, loadOrders, loadProductsAndCategories]);

  // Limpiar ObjectURL del comprobante al cerrar modal
  useEffect(() => {
    return () => {
      if (receiptPreview?.url) {
        URL.revokeObjectURL(receiptPreview.url);
      }
    };
  }, [receiptPreview]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSubmitting(true);
    try {
      const res = await loginAdminApi(loginEmail, loginPassword);
      saveAdminToken(res.token);
      setToken(res.token);
      setAdmin(res.admin);
      setLoginPassword('');
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.'
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setToken(null);
    setAdmin(null);
    setSelectedOrder(null);
  };

  const handleOpenOrder = async (orderId: string) => {
    if (!token) return;
    setGlobalError(null);
    setReviewNotes('');
    if (receiptPreview?.url) {
      URL.revokeObjectURL(receiptPreview.url);
      setReceiptPreview(null);
    }
    try {
      const detail = await getAdminOrderDetailApi(token, orderId);
      setSelectedOrder(detail);
      setReviewNotes(detail.receipt?.reviewNotes || '');
      if (detail.receipt) {
        fetchReceiptBlobApi(token, orderId)
          .then((blobData) => setReceiptPreview(blobData))
          .catch(() => setReceiptPreview(null));
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'No se pudo abrir el detalle de la orden.'
      );
    }
  };

  const handleReviewOrder = async (
    nextStatus: 'confirmed' | 'rejected' | 'delivered'
  ) => {
    if (!token || !selectedOrder) return;
    setReviewSubmitting(true);
    setGlobalError(null);
    setGlobalSuccess(null);
    try {
      const updated = await reviewAdminOrderApi(
        token,
        selectedOrder.orderId,
        nextStatus,
        reviewNotes
      );
      setSelectedOrder(updated);
      setGlobalSuccess(
        `Orden ${updated.orderCode} actualizada a "${STATUS_META[updated.status].label}".`
      );
      await loadOrders(token, statusFilter);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error al actualizar el estado.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleSaveVariantQuick = async (variantId: string) => {
    if (!token) return;
    const edit = variantEdits[variantId];
    if (!edit) return;
    setSavingVariantId(variantId);
    setGlobalError(null);
    setGlobalSuccess(null);
    try {
      await updateAdminVariantApi(token, variantId, {
        price: Number(edit.price),
        stock: Number(edit.stock),
      });
      setGlobalSuccess('Precio y stock de variante actualizados.');
      await loadProductsAndCategories(token);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error actualizando variante.'
      );
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleOpenEditProduct = (prod: ApiProduct) => {
    setEditingProduct(prod);
    setEditCategoryId(prod.category.id);
    setEditName(prod.name);
    setEditSlug(prod.slug);
    setEditDescription(prod.description);
    setEditIsActive(Boolean(prod.isActive ?? true));
    setEditImageFile(null);

    const attrsList: DraftAttribute[] = Object.entries(prod.attributes ?? {}).map(
      ([key, value]) => ({
        key,
        value: Array.isArray(value) ? value.join(', ') : String(value ?? ''),
      })
    );
    setEditAttributes(
      attrsList.length > 0 ? attrsList : [{ key: 'origen', value: 'Comunidad Kasaychi' }]
    );
    setAddVariantDraft({
      sku: '',
      label: '',
      measureValue: '500',
      measureUnit: 'g',
      price: '5.00',
      stock: '10',
    });
  };

  const handleUpdateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editingProduct) return;
    setGlobalError(null);
    setGlobalSuccess(null);

    const attributesObj: Record<string, unknown> = {};
    for (const attr of editAttributes) {
      const k = attr.key.trim();
      const v = attr.value.trim();
      if (!k || !v) continue;
      if (k === 'ingredientes' && v.includes(',')) {
        attributesObj[k] = v
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      } else if (v === 'true' || v === 'false') {
        attributesObj[k] = v === 'true';
      } else if (!Number.isNaN(Number(v)) && v !== '') {
        attributesObj[k] = Number(v);
      } else {
        attributesObj[k] = v;
      }
    }

    const formData = new FormData();
    formData.append('categoryId', editCategoryId);
    formData.append('name', editName.trim());
    formData.append('slug', (editSlug || slugify(editName)).trim());
    formData.append('description', editDescription.trim());
    formData.append('isActive', String(editIsActive));
    formData.append('attributes', JSON.stringify(attributesObj));
    if (editImageFile) {
      formData.append('image', editImageFile, editImageFile.name);
    }

    setUpdatingProduct(true);
    try {
      await updateAdminProductApi(token, editingProduct.id, formData);
      setGlobalSuccess(`Producto "${editName}" actualizado correctamente.`);
      setEditingProduct(null);
      await loadProductsAndCategories(token);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error actualizando el producto.'
      );
    } finally {
      setUpdatingProduct(false);
    }
  };

  const handleAddVariantToExisting = async () => {
    if (!token || !editingProduct) return;
    if (!addVariantDraft.sku.trim() || !addVariantDraft.label.trim()) {
      setGlobalError('Ingresa el SKU y la etiqueta de la nueva variante.');
      return;
    }
    setAddingVariant(true);
    setGlobalError(null);
    setGlobalSuccess(null);
    try {
      await createAdminVariantApi(token, editingProduct.id, {
        sku: addVariantDraft.sku.trim(),
        label: addVariantDraft.label.trim(),
        measureValue: Number(addVariantDraft.measureValue),
        measureUnit: addVariantDraft.measureUnit,
        price: Number(addVariantDraft.price),
        stock: Number(addVariantDraft.stock),
      });
      setGlobalSuccess(`Variante "${addVariantDraft.label}" agregada.`);
      setAddVariantDraft({
        sku: '',
        label: '',
        measureValue: '500',
        measureUnit: 'g',
        price: '5.00',
        stock: '10',
      });
      await loadProductsAndCategories(token);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error agregando la nueva variante.'
      );
    } finally {
      setAddingVariant(false);
    }
  };

  const handleArchiveProduct = async (productId: string, productName: string) => {
    if (!token) return;
    if (!window.confirm(`¿Desactivar "${productName}" del catálogo público?`)) return;
    setGlobalError(null);
    setGlobalSuccess(null);
    try {
      await archiveAdminProductApi(token, productId);
      setGlobalSuccess(`Producto "${productName}" desactivado.`);
      await loadProductsAndCategories(token);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error desactivando producto.'
      );
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setGlobalError(null);
    setGlobalSuccess(null);

    if (!newImageFile) {
      setGlobalError('Debes seleccionar una fotografía del producto.');
      return;
    }

    const attributesObj: Record<string, string> = {};
    for (const attr of newAttributes) {
      if (attr.key.trim() && attr.value.trim()) {
        attributesObj[attr.key.trim()] = attr.value.trim();
      }
    }

    const formData = new FormData();
    formData.append('categoryId', newCategoryId);
    formData.append('name', newName.trim());
    formData.append('slug', (newSlug || slugify(newName)).trim());
    formData.append('description', newDescription.trim());
    formData.append('image', newImageFile, newImageFile.name);
    formData.append('attributes', JSON.stringify(attributesObj));
    formData.append(
      'variants',
      JSON.stringify(
        newVariants.map((v) => ({
          sku: v.sku.trim(),
          label: v.label.trim(),
          measureValue: Number(v.measureValue),
          measureUnit: v.measureUnit,
          price: Number(v.price),
          stock: Number(v.stock),
        }))
      )
    );

    setCreatingProduct(true);
    try {
      await createAdminProductApi(token, formData);
      setGlobalSuccess(`Producto "${newName}" creado y publicado en la tienda.`);
      setNewName('');
      setNewSlug('');
      setNewDescription('');
      setNewImageFile(null);
      setShowNewProductForm(false);
      await loadProductsAndCategories(token);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Error creando producto.'
      );
    } finally {
      setCreatingProduct(false);
    }
  };

  if (authLoading) {
    return (
      <div className="bg-white border border-stone-200 p-12 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-institutional-blue">
          Verificando sesión de administrador...
        </p>
      </div>
    );
  }

  // ============================================================================
  // PANTALLA DE LOGIN (/admin)
  // ============================================================================
  if (!token || !admin) {
    return (
      <div className="max-w-md mx-auto bg-white border border-stone-200 p-8 md:p-10 shadow-xl">
        <div className="w-12 h-12 bg-institutional-blue text-andean-wheat flex items-center justify-center mb-6">
          <Lock className="w-6 h-6" />
        </div>
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-ancestral-gold block mb-2">
          Acceso Restringido
        </span>
        <h2 className="text-2xl font-bold text-institutional-blue mb-2">
          Panel de Administración
        </h2>
        <p className="text-sm text-stone-600 font-serif mb-6">
          Ingresa con tu cuenta de administrador de la Comunidad Kasaychi para confirmar ventas y gestionar productos.
        </p>

        {loginError && (
          <div className="bg-red-50 border-l-4 border-red-600 p-3.5 mb-5 flex items-start gap-2.5 text-red-900 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{loginError}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-2"
            >
              Correo Electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full px-4 py-3 bg-paper border border-stone-200 text-sm focus:outline-none focus:border-ancestral-gold"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-2"
            >
              Contraseña
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-4 py-3 bg-paper border border-stone-200 text-sm focus:outline-none focus:border-ancestral-gold"
            />
          </div>

          <button
            type="submit"
            disabled={loginSubmitting}
            className="w-full bg-ancestral-gold text-white py-3.5 px-6 text-xs font-bold uppercase tracking-[0.2em] hover:bg-institutional-blue disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loginSubmitting ? 'Verificando...' : 'Ingresar al Panel'}
          </button>
        </form>
      </div>
    );
  }

  // ============================================================================
  // PANEL PRINCIPAL DEL ADMINISTRADOR
  // ============================================================================
  return (
    <div className="space-y-8">
      {/* Barra superior del panel */}
      <div className="bg-white border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-2 border transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-ancestral-gold text-white border-ancestral-gold'
                : 'bg-paper text-stone-700 border-stone-200 hover:border-ancestral-gold'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            Pedidos y Comprobantes
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-5 py-3 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-2 border transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'bg-ancestral-gold text-white border-ancestral-gold'
                : 'bg-paper text-stone-700 border-stone-200 hover:border-ancestral-gold'
            }`}
          >
            <Package className="w-4 h-4" />
            Productos y Stock
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs font-bold text-institutional-blue">
              {admin.fullName}
            </p>
            <p className="text-[11px] text-stone-500">{admin.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2.5 border border-stone-200 bg-paper text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-red-600 hover:border-red-300 inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>
      </div>

      {/* Alertas globales */}
      {globalError && (
        <div className="bg-red-50 border-l-4 border-red-600 p-4 flex items-center justify-between gap-4 text-red-900 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{globalError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {globalSuccess && (
        <div className="bg-emerald-50 border-l-4 border-emerald-600 p-4 flex items-center justify-between gap-4 text-emerald-800 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{globalSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setGlobalSuccess(null)}
            className="cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ====================================================================
          PESTAÑA 1: PEDIDOS Y COMPROBANTES
          ==================================================================== */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all', 'Todos'],
                  ['pending_verification', 'Pendientes'],
                  ['confirmed', 'Confirmados'],
                  ['delivered', 'Entregados'],
                  ['rejected', 'Rechazados'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                    statusFilter === key
                      ? 'bg-institutional-blue text-white border-ancestral-gold'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-ancestral-gold'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => loadOrders(token, statusFilter)}
              className="px-4 py-2 border border-stone-200 bg-white text-xs font-bold uppercase tracking-wider text-institutional-blue hover:border-ancestral-gold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualizar
            </button>
          </div>

          {ordersLoading ? (
            <div className="bg-white border border-stone-200 p-10 text-center text-sm text-stone-500">
              Cargando pedidos...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-stone-200 p-10 text-center text-sm text-stone-500">
              No hay pedidos en esta categoría.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {orders.map((order) => (
                <div
                  key={order.orderId}
                  className="bg-white border border-stone-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-ancestral-gold/60 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-bold text-base text-institutional-blue">
                        {order.orderCode}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                          STATUS_META[order.status].className
                        }`}
                      >
                        {STATUS_META[order.status].label}
                      </span>
                      <span className="text-xs text-stone-500">
                        {new Date(order.createdAt).toLocaleString('es-EC')}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-institutional-blue">
                      {order.customer.fullName}{' '}
                      <span className="text-xs font-normal text-stone-500">
                        (CI/RUC: {order.customer.identification} ·{' '}
                        {order.customer.phone})
                      </span>
                    </p>
                    <p className="text-xs text-stone-500">
                      Ref. transferencia:{' '}
                      <strong>{order.receipt?.referenceNumber || 'N/A'}</strong> ·{' '}
                      {order.totals.totalItems} ítems ·{' '}
                      {order.deliveryMethod === 'pickup_community'
                        ? 'Retiro en comunidad'
                        : `${order.shipping.city}, ${order.shipping.province}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="block text-[10px] uppercase tracking-wider text-stone-400">
                        Total
                      </span>
                      <span className="text-xl font-bold text-ancestral-gold">
                        ${order.totals.total.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenOrder(order.orderId)}
                      className="px-4 py-2.5 bg-ancestral-gold text-white text-xs font-bold uppercase tracking-widest hover:bg-institutional-blue transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Revisar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          PESTAÑA 2: GESTIÓN DE PRODUCTOS Y STOCK
          ==================================================================== */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-institutional-blue">
              Catálogo en PostgreSQL ({products.length} productos)
            </h2>
            <button
              type="button"
              onClick={() => setShowNewProductForm((prev) => !prev)}
              className="px-5 py-3 bg-ancestral-gold text-white text-xs font-bold uppercase tracking-widest hover:bg-institutional-blue transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showNewProductForm ? 'Cerrar Formulario' : 'Subir Nuevo Producto'}
            </button>
          </div>

          {/* Formulario para crear producto nuevo con JSONB + variantes */}
          {showNewProductForm && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-white border border-ancestral-gold/60 p-6 md:p-8 space-y-6"
            >
              <h3 className="text-lg font-bold text-institutional-blue uppercase tracking-wider border-b border-stone-200 pb-3">
                Nuevo Producto Comunitario
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Categoría *
                  </label>
                  <select
                    required
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Nombre del Producto *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      setNewSlug(slugify(e.target.value));
                    }}
                    placeholder="Ej. Yogurt Natural de Mora"
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Slug (URL amigable) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newSlug}
                    onChange={(e) => setNewSlug(slugify(e.target.value))}
                    placeholder="yogurt-natural-mora"
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Fotografía del Producto (JPG/PNG/WEBP) *
                  </label>
                  <label className="flex items-center gap-2 px-4 py-2.5 bg-paper border border-dashed border-ancestral-gold/70 text-xs cursor-pointer">
                    <Upload className="w-4 h-4 text-ancestral-gold" />
                    <span className="truncate">
                      {newImageFile ? newImageFile.name : 'Seleccionar imagen...'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        setNewImageFile(e.target.files?.[0] ?? null)
                      }
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Descripción *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Describe la elaboración artesanal y cualidades del producto..."
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  />
                </div>
              </div>

              {/* Editor dinámico de Atributos Variables (JSONB) */}
              <div className="border-t border-stone-200 pt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ancestral-gold">
                    Atributos Variables (JSONB — según tipo de producto)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewAttributes((prev) => [...prev, { key: '', value: '' }])
                    }
                    className="text-xs font-bold uppercase tracking-wider text-institutional-blue hover:text-ancestral-gold cursor-pointer"
                  >
                    + Agregar Atributo
                  </button>
                </div>
                {newAttributes.map((attr, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={attr.key}
                      onChange={(e) =>
                        setNewAttributes((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Ej. tipo_leche, material, maduracion_dias"
                      className="col-span-5 px-3 py-2 bg-paper border border-stone-200 text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={attr.value}
                      onChange={(e) =>
                        setNewAttributes((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Valor del atributo"
                      className="col-span-6 px-3 py-2 bg-paper border border-stone-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNewAttributes((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex items-center justify-center text-stone-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Constructor de Variantes / Presentaciones */}
              <div className="border-t border-stone-200 pt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ancestral-gold">
                    Presentaciones / Variantes (SKU, Medida, Precio y Stock) *
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewVariants((prev) => [
                        ...prev,
                        {
                          sku: '',
                          label: '',
                          measureValue: '1',
                          measureUnit: 'kg',
                          price: '8.00',
                          stock: '10',
                        },
                      ])
                    }
                    className="text-xs font-bold uppercase tracking-wider text-institutional-blue hover:text-ancestral-gold cursor-pointer"
                  >
                    + Agregar Variante
                  </button>
                </div>

                {newVariants.map((variant, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-2 md:grid-cols-12 gap-2 p-3 bg-paper border border-stone-200"
                  >
                    <input
                      type="text"
                      required
                      value={variant.sku}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, sku: e.target.value } : v
                          )
                        )
                      }
                      placeholder="SKU (KAS-001)"
                      className="md:col-span-2 px-3 py-2 bg-white border border-stone-200 text-xs font-mono"
                    />
                    <input
                      type="text"
                      required
                      value={variant.label}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, label: e.target.value } : v
                          )
                        )
                      }
                      placeholder="Etiqueta (500 g)"
                      className="md:col-span-3 px-3 py-2 bg-white border border-stone-200 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={variant.measureValue}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, measureValue: e.target.value } : v
                          )
                        )
                      }
                      placeholder="Medida"
                      className="md:col-span-2 px-3 py-2 bg-white border border-stone-200 text-xs"
                    />
                    <select
                      value={variant.measureUnit}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx
                              ? { ...v, measureUnit: e.target.value as MeasureUnit }
                              : v
                          )
                        )
                      }
                      className="md:col-span-1 px-2 py-2 bg-white border border-stone-200 text-xs"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                      <option value="ml">ml</option>
                      <option value="l">l</option>
                      <option value="unidad">ud</option>
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={variant.price}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, price: e.target.value } : v
                          )
                        )
                      }
                      placeholder="Precio $"
                      className="md:col-span-2 px-3 py-2 bg-white border border-stone-200 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      required
                      value={variant.stock}
                      onChange={(e) =>
                        setNewVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, stock: e.target.value } : v
                          )
                        )
                      }
                      placeholder="Stock"
                      className="md:col-span-1 px-2 py-2 bg-white border border-stone-200 text-xs"
                    />
                    {newVariants.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setNewVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="md:col-span-1 flex items-center justify-center text-stone-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingProduct}
                  className="px-8 py-3.5 bg-ancestral-gold text-white text-xs font-bold uppercase tracking-[0.2em] hover:bg-institutional-blue disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {creatingProduct ? 'Guardando Producto...' : 'Publicar Producto'}
                </button>
              </div>
            </form>
          )}

          {/* Listado de productos con edición rápida de precio/stock */}
          {productsLoading ? (
            <div className="bg-white border border-stone-200 p-10 text-center text-sm text-stone-500">
              Cargando catálogo...
            </div>
          ) : (
            <div className="space-y-4">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-white border border-stone-200 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <img
                        src={resolveAssetUrl(prod.imageUrl)}
                        alt={prod.name}
                        className="w-16 h-16 object-cover border border-stone-200 flex-shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-institutional-blue">
                            {prod.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                              prod.isActive
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-red-50 border-red-300 text-red-900'
                            }`}
                          >
                            {prod.isActive ? 'Activo' : 'Inactivo'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500">
                          {prod.category.name} · Slug: <code>{prod.slug}</code> ·
                          Vendidos: <strong>{prod.totalUnitsSold}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditProduct(prod)}
                        className="px-3 py-2 border border-stone-200 bg-paper text-xs font-bold uppercase tracking-wider text-institutional-blue hover:border-ancestral-gold hover:text-ancestral-gold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>

                      {prod.isActive && (
                        <button
                          type="button"
                          onClick={() => handleArchiveProduct(prod.id, prod.name)}
                          className="px-3 py-2 border border-stone-200 text-xs font-bold uppercase tracking-wider text-stone-500 hover:text-red-600 hover:border-red-300 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Desactivar
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tabla rápida de variantes */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {prod.variants.map((v) => {
                      const draft = variantEdits[v.id] ?? {
                        price: String(v.price),
                        stock: String(v.stock),
                      };
                      return (
                        <div
                          key={v.id}
                          className="bg-paper border border-stone-200 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-institutional-blue">
                              {v.label}
                            </span>
                            <span className="font-mono text-[10px] text-stone-400">
                              {v.sku} ({v.measureValue} {v.measureUnit})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1">
                              <label className="block text-[10px] uppercase text-stone-400">
                                Precio $
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                value={draft.price}
                                onChange={(e) =>
                                  setVariantEdits((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, price: e.target.value },
                                  }))
                                }
                                className="w-full px-2 py-1 bg-white border border-stone-200 text-xs"
                              />
                            </div>
                            <div className="w-20">
                              <label className="block text-[10px] uppercase text-stone-400">
                                Stock
                              </label>
                              <input
                                type="number"
                                value={draft.stock}
                                onChange={(e) =>
                                  setVariantEdits((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, stock: e.target.value },
                                  }))
                                }
                                className="w-full px-2 py-1 bg-white border border-stone-200 text-xs"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={savingVariantId === v.id}
                              onClick={() => handleSaveVariantQuick(v.id)}
                              title="Guardar cambios de variante"
                              className="mt-4 p-2 bg-ancestral-gold text-white hover:bg-institutional-blue disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          MODAL DE EDICIÓN DE PRODUCTO EXISTENTE (DATOS, FOTO, JSONB Y NUEVA VARIANTE)
          ==================================================================== */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-institutional-blue/80 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingProduct(null)}
        >
          <div
            className="bg-white border border-stone-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-ancestral-gold">
                  Modo Edición
                </span>
                <h3 className="text-2xl font-bold text-institutional-blue">
                  Editar: {editingProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Cerrar modal de edición"
                className="p-2 text-stone-400 hover:text-institutional-blue cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Categoría
                  </label>
                  <select
                    required
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Estado en Tienda
                  </label>
                  <select
                    value={editIsActive ? 'true' : 'false'}
                    onChange={(e) => setEditIsActive(e.target.value === 'true')}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  >
                    <option value="true">Activo (visible en catálogo)</option>
                    <option value="false">Inactivo (oculto)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Nombre del Producto
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Slug (URL)
                  </label>
                  <input
                    type="text"
                    required
                    value={editSlug}
                    onChange={(e) => setEditSlug(slugify(e.target.value))}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm font-mono"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Cambiar Fotografía (Opcional)
                  </label>
                  <div className="flex items-center gap-4">
                    <img
                      src={resolveAssetUrl(editingProduct.imageUrl)}
                      alt={editingProduct.name}
                      className="w-14 h-14 object-cover border border-stone-200 flex-shrink-0"
                    />
                    <label className="flex-1 flex items-center gap-2 px-4 py-2.5 bg-paper border border-dashed border-ancestral-gold/70 text-xs cursor-pointer">
                      <Upload className="w-4 h-4 text-ancestral-gold" />
                      <span className="truncate">
                        {editImageFile
                          ? editImageFile.name
                          : 'Mantener imagen actual o haz clic para subir una nueva...'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e: ChangeEvent<HTMLInputElement>) =>
                          setEditImageFile(e.target.files?.[0] ?? null)
                        }
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue mb-1.5">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full px-4 py-2.5 bg-paper border border-stone-200 text-sm"
                  />
                </div>
              </div>

              {/* Atributos JSONB editables */}
              <div className="border-t border-stone-200 pt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ancestral-gold">
                    Atributos Variables (JSONB)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditAttributes((prev) => [...prev, { key: '', value: '' }])
                    }
                    className="text-xs font-bold uppercase tracking-wider text-institutional-blue hover:text-ancestral-gold cursor-pointer"
                  >
                    + Agregar Atributo
                  </button>
                </div>
                {editAttributes.map((attr, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={attr.key}
                      onChange={(e) =>
                        setEditAttributes((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item
                          )
                        )
                      }
                      placeholder="clave"
                      className="col-span-5 px-3 py-2 bg-paper border border-stone-200 text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={attr.value}
                      onChange={(e) =>
                        setEditAttributes((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, value: e.target.value } : item
                          )
                        )
                      }
                      placeholder="valor"
                      className="col-span-6 px-3 py-2 bg-paper border border-stone-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditAttributes((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex items-center justify-center text-stone-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-3 border border-stone-200 text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-institutional-blue cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={updatingProduct}
                  className="px-6 py-3 bg-ancestral-gold text-white text-xs font-bold uppercase tracking-[0.2em] hover:bg-institutional-blue disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {updatingProduct ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>

            {/* Sección rápida: Agregar una nueva variante a este producto */}
            <div className="border-t border-stone-200 pt-5 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-ancestral-gold block">
                Agregar Nueva Presentación / Variante a este Producto
              </span>
              <div className="grid grid-cols-2 md:grid-cols-12 gap-2 p-3 bg-paper border border-stone-200">
                <input
                  type="text"
                  value={addVariantDraft.sku}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({ ...p, sku: e.target.value }))
                  }
                  placeholder="SKU"
                  className="md:col-span-2 px-2.5 py-2 bg-white border border-stone-200 text-xs font-mono"
                />
                <input
                  type="text"
                  value={addVariantDraft.label}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({ ...p, label: e.target.value }))
                  }
                  placeholder="Etiqueta"
                  className="md:col-span-3 px-2.5 py-2 bg-white border border-stone-200 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={addVariantDraft.measureValue}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({
                      ...p,
                      measureValue: e.target.value,
                    }))
                  }
                  placeholder="Medida"
                  className="md:col-span-2 px-2.5 py-2 bg-white border border-stone-200 text-xs"
                />
                <select
                  value={addVariantDraft.measureUnit}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({
                      ...p,
                      measureUnit: e.target.value as MeasureUnit,
                    }))
                  }
                  className="md:col-span-1 px-1.5 py-2 bg-white border border-stone-200 text-xs"
                >
                  <option value="g">g</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="l">l</option>
                  <option value="unidad">ud</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={addVariantDraft.price}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({ ...p, price: e.target.value }))
                  }
                  placeholder="Precio"
                  className="md:col-span-2 px-2.5 py-2 bg-white border border-stone-200 text-xs"
                />
                <input
                  type="number"
                  value={addVariantDraft.stock}
                  onChange={(e) =>
                    setAddVariantDraft((p) => ({ ...p, stock: e.target.value }))
                  }
                  placeholder="Stock"
                  className="md:col-span-2 px-2.5 py-2 bg-white border border-stone-200 text-xs"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={addingVariant}
                  onClick={handleAddVariantToExisting}
                  className="px-4 py-2 bg-institutional-blue text-white text-xs font-bold uppercase tracking-wider hover:bg-ancestral-gold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {addingVariant ? 'Agregando...' : 'Añadir Variante'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL DE DETALLE DE ORDEN + VISOR DE COMPROBANTE PRIVADO
          ==================================================================== */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-institutional-blue/80 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white border border-stone-200 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-ancestral-gold">
                  Revisión de Pedido
                </span>
                <h3 className="text-2xl font-bold text-institutional-blue">
                  {selectedOrder.orderCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar modal"
                className="p-2 text-stone-400 hover:text-institutional-blue cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Columna Izquierda: Cliente + Ítems */}
              <div className="space-y-4">
                <div className="bg-paper border border-stone-200 p-4 text-xs space-y-1.5">
                  <p className="font-bold uppercase tracking-wider text-ancestral-gold">
                    Cliente y Entrega
                  </p>
                  <p className="text-sm font-bold text-institutional-blue">
                    {selectedOrder.customer.fullName}
                  </p>
                  <p className="text-stone-600">
                    CI/RUC: {selectedOrder.customer.identification} · Tel:{' '}
                    {selectedOrder.customer.phone}
                  </p>
                  <p className="text-stone-600">{selectedOrder.customer.email}</p>
                  <p className="text-stone-600">
                    {selectedOrder.deliveryMethod === 'pickup_community'
                      ? 'Retiro en Comunidad Kasaychi'
                      : `${selectedOrder.shipping.address}, ${selectedOrder.shipping.city} (${selectedOrder.shipping.province})`}
                  </p>
                  {selectedOrder.notes && (
                    <p className="text-stone-500 italic">
                      Nota: {selectedOrder.notes}
                    </p>
                  )}
                </div>

                <div className="bg-paper border border-stone-200 p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-ancestral-gold">
                    Productos Solicitados
                  </p>
                  <div className="divide-y divide-stone-200">
                    {selectedOrder.items.map((item) => (
                      <div
                        key={item.variantId}
                        className="py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-institutional-blue">
                            {item.productName}
                          </p>
                          <p className="text-stone-500">
                            {item.variantLabel} · {item.quantity} x $
                            {item.unitPrice.toFixed(2)}
                          </p>
                        </div>
                        <span className="font-bold text-institutional-blue">
                          ${item.subtotal.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-stone-200 flex justify-between text-sm font-bold text-institutional-blue">
                    <span>Total a Verificar</span>
                    <span className="text-ancestral-gold">
                      ${selectedOrder.totals.total.toFixed(2)} USD
                    </span>
                  </div>
                </div>
              </div>

              {/* Columna Derecha: Comprobante Bancario Privado + Acciones */}
              <div className="space-y-4">
                <div className="bg-paper border border-stone-200 p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-ancestral-gold">
                    Comprobante de Transferencia (Privado)
                  </p>
                  <p className="text-xs text-stone-600">
                    Referencia:{' '}
                    <strong className="text-institutional-blue">
                      {selectedOrder.receipt?.referenceNumber}
                    </strong>{' '}
                    · Fecha: {selectedOrder.receipt?.transferDate}
                  </p>

                  {receiptPreview ? (
                    receiptPreview.contentType.includes('pdf') ? (
                      <a
                        href={receiptPreview.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block px-4 py-2 bg-institutional-blue text-white text-xs font-bold uppercase tracking-wider"
                      >
                        Abrir Comprobante PDF en nueva pestaña
                      </a>
                    ) : (
                      <img
                        src={receiptPreview.url}
                        alt="Comprobante de transferencia"
                        className="w-full max-h-64 object-contain bg-white border border-stone-200 p-1"
                      />
                    )
                  ) : (
                    <p className="text-xs text-stone-500 italic">
                      Cargando archivo del comprobante...
                    </p>
                  )}
                </div>

                {/* Notas y Botones de Revisión */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-institutional-blue">
                    Observaciones de Revisión (Opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Ej. Transferencia verificada en banca móvil..."
                    className="w-full px-3 py-2 bg-paper border border-stone-200 text-xs"
                  />

                  <div className="flex flex-wrap gap-2">
                    {selectedOrder.status === 'pending_verification' && (
                      <>
                        <button
                          type="button"
                          disabled={reviewSubmitting}
                          onClick={() => handleReviewOrder('confirmed')}
                          className="flex-1 py-3 px-4 bg-emerald-700 text-white text-xs font-bold uppercase tracking-wider hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Confirmar Venta (Descuenta Stock)
                        </button>
                        <button
                          type="button"
                          disabled={reviewSubmitting}
                          onClick={() => handleReviewOrder('rejected')}
                          className="py-3 px-4 bg-red-700 text-white text-xs font-bold uppercase tracking-wider hover:bg-red-800 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          Rechazar
                        </button>
                      </>
                    )}

                    {selectedOrder.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={reviewSubmitting}
                        onClick={() => handleReviewOrder('delivered')}
                        className="w-full py-3 px-4 bg-ancestral-gold text-white text-xs font-bold uppercase tracking-wider hover:bg-institutional-blue disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Truck className="w-4 h-4" />
                        Marcar como Entregada
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
