import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  CategoryInfo,
  CustomerRecord,
  DailyCashRecord,
  DefectCategoryInfo,
  InstallationOrder,
  InternetPayment,
  InternetPlan,
  Movement,
  ONTUnit,
  OperatorUser,
  Product,
  SaleInvoice,
  Supplier,
  Technician,
  WarrantyReturn,
} from '../types/inventory';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Operation Notice: ', JSON.stringify(errInfo));
}

/**
 * Sanitizes object so Firestore never throws "Unsupported field value: undefined"
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        clean[key] = sanitizeForFirestore(value);
      }
    }
    return clean as any;
  }
  return data;
}

// -------------------------------------------------------------
// PRODUCTOS
// -------------------------------------------------------------

export async function saveProductToCloud(product: Product): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const cleanData = sanitizeForFirestore(product);
    await setDoc(doc(db, 'products', product.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromCloud(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchProductsFromCloud(): Promise<Product[] | null> {
  const path = 'products';
  try {
    const snapshot = await getDocs(collection(db, 'products'));
    return snapshot.docs.map((docSnap) => docSnap.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToProducts(
  onUpdate: (products: Product[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as Product);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'products');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// UNIDADES ONT (Seriales y MAC)
// -------------------------------------------------------------

export async function saveONTUnitToCloud(unit: ONTUnit): Promise<void> {
  const path = `ontUnits/${unit.id}`;
  try {
    const cleanData = sanitizeForFirestore(unit);
    await setDoc(doc(db, 'ontUnits', unit.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveONTUnitsBatchToCloud(units: ONTUnit[]): Promise<void> {
  if (units.length === 0) return;
  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < units.length; i += CHUNK_SIZE) {
      const chunk = units.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const unit of chunk) {
        const cleanData = sanitizeForFirestore(unit);
        batch.set(doc(db, 'ontUnits', unit.id), cleanData);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'ontUnits/batch');
    throw error;
  }
}

export async function savePurchaseEntryAtomicallyToCloud(params: {
  ontUnits?: ONTUnit[];
  movement: Movement;
  updatedProduct?: Product;
}): Promise<void> {
  const { ontUnits = [], movement, updatedProduct } = params;
  const operations: Array<{ col: string; id: string; data: unknown }> = [];

  for (const unit of ontUnits) {
    operations.push({
      col: 'ontUnits',
      id: unit.id,
      data: sanitizeForFirestore(unit),
    });
  }

  operations.push({
    col: 'movements',
    id: movement.id,
    data: sanitizeForFirestore(movement),
  });

  if (updatedProduct) {
    operations.push({
      col: 'products',
      id: updatedProduct.id,
      data: sanitizeForFirestore(updatedProduct),
    });
  }

  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
      const chunk = operations.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(doc(db, op.col, op.id), op.data as Record<string, unknown>);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `purchaseEntry/${movement.id}`);
    throw error;
  }
}

export async function deleteONTUnitFromCloud(unitId: string): Promise<void> {
  const path = `ontUnits/${unitId}`;
  try {
    await deleteDoc(doc(db, 'ontUnits', unitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
}

async function deleteONTIdsBatch(unitIds: string[]): Promise<number> {
  if (unitIds.length === 0) return 0;
  const CHUNK_SIZE = 450;
  for (let i = 0; i < unitIds.length; i += CHUNK_SIZE) {
    const chunk = unitIds.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, 'ontUnits', id));
    }
    await batch.commit();
  }
  return unitIds.length;
}

async function deleteMovementIdsBatch(movementIds: string[]): Promise<number> {
  if (movementIds.length === 0) return 0;
  const CHUNK_SIZE = 450;
  for (let i = 0; i < movementIds.length; i += CHUNK_SIZE) {
    const chunk = movementIds.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.delete(doc(db, 'movements', id));
    }
    await batch.commit();
  }
  return movementIds.length;
}

export async function deleteAllONTUnitsAndResetStockInCloud(
  knownUnits: ONTUnit[],
  updatedProducts: Product[]
): Promise<{ deletedUnits: number; deletedMovementIds: string[] }> {
  try {
    const [cloudSnap, movSnap] = await Promise.all([
      getDocs(collection(db, 'ontUnits')),
      getDocs(collection(db, 'movements')),
    ]);

    const unitIds = new Set<string>(knownUnits.map((u) => u.id));
    cloudSnap.forEach((docSnap) => {
      unitIds.add(docSnap.id);
    });

    const movIdsToDelete: string[] = [];
    movSnap.forEach((docSnap) => {
      const m = docSnap.data() as Partial<Movement>;
      if (
        m.type === 'ENTRADA' &&
        (m.isONT || (Array.isArray(m.selectedSerials) && m.selectedSerials.length > 0))
      ) {
        movIdsToDelete.push(docSnap.id);
      }
    });

    const deletedUnits = await deleteONTIdsBatch(Array.from(unitIds));
    await deleteMovementIdsBatch(movIdsToDelete);

    for (const prod of updatedProducts) {
      try {
        await setDoc(doc(db, 'products', prod.id), sanitizeForFirestore(prod));
      } catch (prodErr) {
        handleFirestoreError(prodErr, OperationType.WRITE, `products/${prod.id}`);
      }
    }

    return { deletedUnits, deletedMovementIds: movIdsToDelete };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'ontUnits/clearAll');
    throw error;
  }
}

export async function deleteProductONTUnitsAndResetStockInCloud(
  productId: string,
  knownUnits: ONTUnit[],
  updatedProduct?: Product
): Promise<{ deletedUnits: number; deletedMovementIds: string[] }> {
  try {
    const [cloudSnap, movSnap] = await Promise.all([
      getDocs(collection(db, 'ontUnits')),
      getDocs(collection(db, 'movements')),
    ]);

    const unitIds = new Set<string>(
      knownUnits.filter((u) => u.productId === productId).map((u) => u.id)
    );
    cloudSnap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<ONTUnit>;
      if (data.productId === productId) {
        unitIds.add(docSnap.id);
      }
    });

    const movIdsToDelete: string[] = [];
    movSnap.forEach((docSnap) => {
      const m = docSnap.data() as Partial<Movement>;
      if (m.type === 'ENTRADA' && m.productId === productId) {
        movIdsToDelete.push(docSnap.id);
      }
    });

    const deletedUnits = await deleteONTIdsBatch(Array.from(unitIds));
    await deleteMovementIdsBatch(movIdsToDelete);

    if (updatedProduct) {
      try {
        await setDoc(
          doc(db, 'products', updatedProduct.id),
          sanitizeForFirestore(updatedProduct)
        );
      } catch (prodErr) {
        handleFirestoreError(prodErr, OperationType.WRITE, `products/${updatedProduct.id}`);
      }
    }

    return { deletedUnits, deletedMovementIds: movIdsToDelete };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ontUnits/product/${productId}`);
    throw error;
  }
}

export async function deleteSupplierMovementsFromCloud(supplierId: string): Promise<string[]> {
  try {
    const movSnap = await getDocs(collection(db, 'movements'));
    const movIdsToDelete: string[] = [];
    movSnap.forEach((docSnap) => {
      const m = docSnap.data() as Partial<Movement>;
      if (m.supplierId === supplierId) {
        movIdsToDelete.push(docSnap.id);
      }
    });
    await deleteMovementIdsBatch(movIdsToDelete);
    return movIdsToDelete;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `movements/supplier/${supplierId}`);
    throw error;
  }
}

export async function fetchONTUnitsFromCloud(): Promise<ONTUnit[] | null> {
  const path = 'ontUnits';
  try {
    const snapshot = await getDocs(collection(db, 'ontUnits'));
    return snapshot.docs.map((docSnap) => docSnap.data() as ONTUnit);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToONTUnits(
  onUpdate: (units: ONTUnit[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'ontUnits'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as ONTUnit);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'ontUnits');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// MOVIMIENTOS (Entradas y Salidas)
// -------------------------------------------------------------

export async function saveMovementToCloud(movement: Movement): Promise<void> {
  const path = `movements/${movement.id}`;
  try {
    const cleanData = sanitizeForFirestore(movement);
    await setDoc(doc(db, 'movements', movement.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMovementFromCloud(movementId: string): Promise<void> {
  const path = `movements/${movementId}`;
  try {
    await deleteDoc(doc(db, 'movements', movementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMovementsFromCloud(): Promise<Movement[] | null> {
  const path = 'movements';
  try {
    const snapshot = await getDocs(collection(db, 'movements'));
    const movs = snapshot.docs.map((docSnap) => docSnap.data() as Movement);
    return movs.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToMovements(
  onUpdate: (movements: Movement[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'movements'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as Movement);
      const sorted = items.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      onUpdate(sorted);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'movements');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// PROVEEDORES
// -------------------------------------------------------------

export async function saveSupplierToCloud(supplier: Supplier): Promise<void> {
  const path = `suppliers/${supplier.id}`;
  try {
    const cleanData = sanitizeForFirestore(supplier);
    await setDoc(doc(db, 'suppliers', supplier.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSupplierFromCloud(supplierId: string): Promise<void> {
  const path = `suppliers/${supplierId}`;
  try {
    await deleteDoc(doc(db, 'suppliers', supplierId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSuppliersFromCloud(): Promise<Supplier[] | null> {
  const path = 'suppliers';
  try {
    const snapshot = await getDocs(collection(db, 'suppliers'));
    return snapshot.docs.map((docSnap) => docSnap.data() as Supplier);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToSuppliers(
  onUpdate: (suppliers: Supplier[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'suppliers'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as Supplier);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'suppliers');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// CUADRE DE CAJA DIARIO
// -------------------------------------------------------------

export async function saveDailyCashToCloud(record: DailyCashRecord): Promise<void> {
  const recordId = record.id || `CUADRE-${record.date}`;
  const path = `dailyCash/${recordId}`;
  try {
    const cleanData = sanitizeForFirestore({
      ...record,
      id: recordId,
    });
    await setDoc(doc(db, 'dailyCash', recordId), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function fetchDailyCashFromCloud(): Promise<DailyCashRecord[] | null> {
  const path = 'dailyCash';
  try {
    const snapshot = await getDocs(collection(db, 'dailyCash'));
    const items = snapshot.docs.map((docSnap) => docSnap.data() as DailyCashRecord);
    return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToDailyCash(
  onUpdate: (records: DailyCashRecord[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'dailyCash'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as DailyCashRecord);
      const sorted = items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onUpdate(sorted);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'dailyCash');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// OPERADORES / USUARIOS
// -------------------------------------------------------------

export async function saveOperatorToCloud(user: OperatorUser): Promise<void> {
  const path = `users/${user.id}`;
  try {
    const cleanData = sanitizeForFirestore(user);
    await setDoc(doc(db, 'users', user.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOperatorFromCloud(userId: string): Promise<void> {
  const path = `users/${userId}`;
  try {
    await deleteDoc(doc(db, 'users', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchOperatorsFromCloud(): Promise<OperatorUser[] | null> {
  const path = 'users';
  try {
    const snapshot = await getDocs(collection(db, 'users'));
    return snapshot.docs.map((docSnap) => docSnap.data() as OperatorUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToOperators(
  onUpdate: (users: OperatorUser[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'users'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as OperatorUser);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'users');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// FACTURAS DE VENTAS Y PAGOS FRACCIONADOS
// -------------------------------------------------------------

export async function saveSaleToCloud(sale: SaleInvoice): Promise<void> {
  const path = `sales/${sale.id}`;
  try {
    const cleanData = sanitizeForFirestore(sale);
    await setDoc(doc(db, 'sales', sale.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSaleFromCloud(saleId: string): Promise<void> {
  const path = `sales/${saleId}`;
  try {
    await deleteDoc(doc(db, 'sales', saleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSalesFromCloud(): Promise<SaleInvoice[] | null> {
  const path = 'sales';
  try {
    const snapshot = await getDocs(collection(db, 'sales'));
    const sales = snapshot.docs.map((docSnap) => docSnap.data() as SaleInvoice);
    return sales.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToSales(
  onUpdate: (sales: SaleInvoice[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'sales'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as SaleInvoice);
      const sorted = items.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      onUpdate(sorted);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'sales');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// CLIENTES REGISTRADOS
// -------------------------------------------------------------

export async function saveCustomerToCloud(customer: CustomerRecord): Promise<void> {
  const path = `customers/${customer.id}`;
  try {
    const cleanData = sanitizeForFirestore(customer);
    await setDoc(doc(db, 'customers', customer.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomerFromCloud(customerId: string): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomersFromCloud(): Promise<CustomerRecord[] | null> {
  const path = 'customers';
  try {
    const snapshot = await getDocs(collection(db, 'customers'));
    return snapshot.docs.map((docSnap) => docSnap.data() as CustomerRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToCustomers(
  onUpdate: (customers: CustomerRecord[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'customers'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as CustomerRecord);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'customers');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// PLANES DE INTERNET SUSCRITOS
// -------------------------------------------------------------

export async function saveInternetPlanToCloud(plan: InternetPlan): Promise<void> {
  const path = `internetPlans/${plan.id}`;
  try {
    const cleanData = sanitizeForFirestore(plan);
    await setDoc(doc(db, 'internetPlans', plan.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInternetPlanFromCloud(planId: string): Promise<void> {
  const path = `internetPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'internetPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchInternetPlansFromCloud(): Promise<InternetPlan[] | null> {
  const path = 'internetPlans';
  try {
    const snapshot = await getDocs(collection(db, 'internetPlans'));
    return snapshot.docs.map((docSnap) => docSnap.data() as InternetPlan);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToInternetPlans(
  onUpdate: (plans: InternetPlan[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'internetPlans'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as InternetPlan);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'internetPlans');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// PAGOS Y ABONOS DE CLIENTES DE INTERNET
// -------------------------------------------------------------

export async function saveInternetPaymentToCloud(payment: InternetPayment): Promise<void> {
  const path = `internetPayments/${payment.id}`;
  try {
    const cleanData = sanitizeForFirestore(payment);
    await setDoc(doc(db, 'internetPayments', payment.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInternetPaymentFromCloud(paymentId: string): Promise<void> {
  const path = `internetPayments/${paymentId}`;
  try {
    await deleteDoc(doc(db, 'internetPayments', paymentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteInternetPaymentsBatchFromCloud(
  paymentIds: string[]
): Promise<number> {
  if (paymentIds.length === 0) return 0;
  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < paymentIds.length; i += CHUNK_SIZE) {
      const chunk = paymentIds.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'internetPayments', id));
      }
      await batch.commit();
    }
    return paymentIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'internetPayments/batch');
    throw error;
  }
}

export async function fetchInternetPaymentsFromCloud(): Promise<InternetPayment[] | null> {
  const path = 'internetPayments';
  try {
    const snapshot = await getDocs(collection(db, 'internetPayments'));
    const items = snapshot.docs.map((docSnap) => docSnap.data() as InternetPayment);
    return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToInternetPayments(
  onUpdate: (payments: InternetPayment[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'internetPayments'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as InternetPayment);
      onUpdate(items.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'internetPayments');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// ÓRDENES DE INSTALACIÓN TÉCNICA DE EQUIPOS FACTURADOS
// -------------------------------------------------------------

export async function saveInstallationOrderToCloud(order: InstallationOrder): Promise<void> {
  const path = `installationOrders/${order.id}`;
  try {
    const cleanData = sanitizeForFirestore(order);
    await setDoc(doc(db, 'installationOrders', order.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInstallationOrderFromCloud(orderId: string): Promise<void> {
  const path = `installationOrders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'installationOrders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchInstallationOrdersFromCloud(): Promise<InstallationOrder[] | null> {
  const path = 'installationOrders';
  try {
    const snapshot = await getDocs(collection(db, 'installationOrders'));
    const items = snapshot.docs.map((docSnap) => docSnap.data() as InstallationOrder);
    return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToInstallationOrders(
  onUpdate: (orders: InstallationOrder[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'installationOrders'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as InstallationOrder);
      onUpdate(items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'installationOrders');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// DIRECTORIO DE TÉCNICOS INSTALADORES
// -------------------------------------------------------------

export async function saveTechnicianToCloud(tech: Technician): Promise<void> {
  const path = `technicians/${tech.id}`;
  try {
    const cleanData = sanitizeForFirestore(tech);
    await setDoc(doc(db, 'technicians', tech.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTechnicianFromCloud(techId: string): Promise<void> {
  const path = `technicians/${techId}`;
  try {
    await deleteDoc(doc(db, 'technicians', techId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchTechniciansFromCloud(): Promise<Technician[] | null> {
  const path = 'technicians';
  try {
    const snapshot = await getDocs(collection(db, 'technicians'));
    const items = snapshot.docs.map((docSnap) => docSnap.data() as Technician);
    return items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToTechnicians(
  onUpdate: (techs: Technician[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'technicians'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as Technician);
      onUpdate(items.sort((a, b) => (a.name || '').localeCompare(b.name || '')));
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'technicians');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// DEVOLUCIONES Y REEMPLAZOS DE MERCANCÍA
// -------------------------------------------------------------

export async function saveWarrantyReturnToCloud(record: WarrantyReturn): Promise<void> {
  const path = `warrantyReturns/${record.id}`;
  try {
    const cleanData = sanitizeForFirestore(record);
    await setDoc(doc(db, 'warrantyReturns', record.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWarrantyReturnFromCloud(returnId: string): Promise<void> {
  const path = `warrantyReturns/${returnId}`;
  try {
    await deleteDoc(doc(db, 'warrantyReturns', returnId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchWarrantyReturnsFromCloud(): Promise<WarrantyReturn[] | null> {
  const path = 'warrantyReturns';
  try {
    const snapshot = await getDocs(collection(db, 'warrantyReturns'));
    const items = snapshot.docs.map((docSnap) => docSnap.data() as WarrantyReturn);
    return items.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToWarrantyReturns(
  onUpdate: (records: WarrantyReturn[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'warrantyReturns'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as WarrantyReturn);
      const sorted = items.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      onUpdate(sorted);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'warrantyReturns');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// CATEGORÍAS DE PRODUCTOS Y PROVEEDORES
// -------------------------------------------------------------

export async function saveCategoryToCloud(category: CategoryInfo): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const cleanData = sanitizeForFirestore(category);
    await setDoc(doc(db, 'categories', category.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCategoriesFromCloud(): Promise<CategoryInfo[] | null> {
  const path = 'categories';
  try {
    const snapshot = await getDocs(collection(db, 'categories'));
    return snapshot.docs.map((docSnap) => docSnap.data() as CategoryInfo);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToCategories(
  onUpdate: (categories: CategoryInfo[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'categories'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as CategoryInfo);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'categories');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// CATEGORÍAS DE DEFECTOS / GARANTÍAS
// -------------------------------------------------------------

export async function saveDefectCategoryToCloud(defect: DefectCategoryInfo): Promise<void> {
  const path = `defectCategories/${defect.id}`;
  try {
    const cleanData = sanitizeForFirestore(defect);
    await setDoc(doc(db, 'defectCategories', defect.id), cleanData);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchDefectCategoriesFromCloud(): Promise<DefectCategoryInfo[] | null> {
  const path = 'defectCategories';
  try {
    const snapshot = await getDocs(collection(db, 'defectCategories'));
    return snapshot.docs.map((docSnap) => docSnap.data() as DefectCategoryInfo);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export function subscribeToDefectCategories(
  onUpdate: (defects: DefectCategoryInfo[]) => void,
  onError?: (error: any) => void
): () => void {
  return onSnapshot(
    collection(db, 'defectCategories'),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as DefectCategoryInfo);
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'defectCategories');
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// LIMPIEZA TOTAL DE MÓDULOS EN FIRESTORE (EMPEZAR DESDE CERO)
// -------------------------------------------------------------

const CLEAN_START_DOC_ID = 'clean_start_20261116_v1';
let cleanStartInFlight: Promise<boolean> | null = null;

async function deleteCollectionDocs(collectionName: string, keepDocId?: string): Promise<void> {
  try {
    const snapshot = await getDocs(collection(db, collectionName));
    for (const docSnap of snapshot.docs) {
      if (keepDocId && docSnap.id === keepDocId) continue;
      await deleteDoc(doc(db, collectionName, docSnap.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionName);
  }
}

export async function clearAllCollectionsFromCloud(
  defaultAdmin: OperatorUser
): Promise<OperatorUser> {
  const collectionsToClear = [
    'products',
    'ontUnits',
    'movements',
    'suppliers',
    'dailyCash',
    'sales',
    'customers',
    'warrantyReturns',
    'categories',
    'defectCategories',
    'internetPlans',
    'internetPayments',
    'installationOrders',
    'technicians',
  ];

  await Promise.all(collectionsToClear.map((col) => deleteCollectionDocs(col)));

  // Preserve primary admin account (USR-001) and remove all other operator accounts
  await deleteCollectionDocs('users', defaultAdmin.id);

  try {
    const adminSnap = await getDocFromServer(doc(db, 'users', defaultAdmin.id));
    if (adminSnap.exists()) {
      return adminSnap.data() as OperatorUser;
    }
  } catch {
    // fallback to saving defaultAdmin
  }

  await saveOperatorToCloud(defaultAdmin);
  return defaultAdmin;
}

/**
 * Ejecuta una única limpieza total de Firestore en el primer arranque tras esta actualización
 * para borrar los datos de prueba anteriores y comenzar todos los módulos desde cero.
 */
export async function ensureCleanStartResetOnce(
  defaultAdmin: OperatorUser
): Promise<{ wiped: boolean; adminUser?: OperatorUser }> {
  if (cleanStartInFlight) {
    const wiped = await cleanStartInFlight;
    return { wiped };
  }

  let resolvedAdmin: OperatorUser | undefined;

  cleanStartInFlight = (async () => {
    try {
      const markerRef = doc(db, 'systemMeta', CLEAN_START_DOC_ID);
      const markerSnap = await getDocFromServer(markerRef);
      if (markerSnap.exists()) {
        return false;
      }

      resolvedAdmin = await clearAllCollectionsFromCloud(defaultAdmin);
      await setDoc(markerRef, {
        cleanStartVersion: CLEAN_START_DOC_ID,
        wipedAt: new Date().toISOString(),
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `systemMeta/${CLEAN_START_DOC_ID}`);
      return false;
    }
  })();

  try {
    const wiped = await cleanStartInFlight;
    return { wiped, adminUser: resolvedAdmin };
  } finally {
    cleanStartInFlight = null;
  }
}

const CLEAN_AX3000_DOC_ID = 'clean_ont_ax3000_20261116_v1';
let cleanAx3000InFlight: Promise<boolean> | null = null;

function isAx3000Text(value?: string): boolean {
  const norm = (value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return norm.includes('onuapax3000') || norm.includes('ax3000');
}

/**
 * Limpieza única de los seriales y MAC de la ONU-AP-AX3000 en Firestore
 * solicitada por el usuario, dejando su stock en 0 sin afectar futuras cargas.
 */
export async function ensureClearAx3000SerialsOnce(): Promise<boolean> {
  if (cleanAx3000InFlight) {
    return cleanAx3000InFlight;
  }

  cleanAx3000InFlight = (async () => {
    try {
      const markerRef = doc(db, 'systemMeta', CLEAN_AX3000_DOC_ID);
      const markerSnap = await getDocFromServer(markerRef);
      if (markerSnap.exists()) {
        return false;
      }

      const [productsSnap, ontSnap] = await Promise.all([
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'ontUnits')),
      ]);

      const matchedProducts: Product[] = [];
      const matchedProductIds = new Set<string>();

      productsSnap.forEach((docSnap) => {
        const prod = docSnap.data() as Product;
        if (
          isAx3000Text(prod.name) ||
          isAx3000Text(prod.model) ||
          isAx3000Text(prod.sku) ||
          isAx3000Text(prod.id)
        ) {
          matchedProductIds.add(prod.id);
          matchedProducts.push(prod);
        }
      });

      const unitIdsToDelete: string[] = [];
      ontSnap.forEach((docSnap) => {
        const unit = docSnap.data() as ONTUnit;
        if (
          matchedProductIds.has(unit.productId) ||
          isAx3000Text(unit.productName) ||
          isAx3000Text(unit.model)
        ) {
          unitIdsToDelete.push(docSnap.id);
        }
      });

      await deleteONTIdsBatch(unitIdsToDelete);

      for (const prod of matchedProducts) {
        if (prod.stock !== 0) {
          try {
            await setDoc(
              doc(db, 'products', prod.id),
              sanitizeForFirestore({ ...prod, stock: 0 })
            );
          } catch (prodErr) {
            handleFirestoreError(prodErr, OperationType.WRITE, `products/${prod.id}`);
          }
        }
      }

      await setDoc(markerRef, {
        cleanStartVersion: CLEAN_AX3000_DOC_ID,
        wipedAt: new Date().toISOString(),
      });

      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `systemMeta/${CLEAN_AX3000_DOC_ID}`);
      return false;
    }
  })();

  try {
    return await cleanAx3000InFlight;
  } finally {
    cleanAx3000InFlight = null;
  }
}

const CLEAN_AX3000_MOVS_DOC_ID = 'clean_movs_ax3000_20261116_v2';
let cleanAx3000MovsInFlight: Promise<boolean> | null = null;

/**
 * Limpieza única de los movimientos/recepciones de entrada (y seriales en Proveedores)
 * asociados a ONU-AP-AX3000 en Firestore para dejar su historial y despachos en 0.
 */
export async function ensureClearAx3000MovementsOnce(): Promise<boolean> {
  if (cleanAx3000MovsInFlight) {
    return cleanAx3000MovsInFlight;
  }

  cleanAx3000MovsInFlight = (async () => {
    try {
      const markerRef = doc(db, 'systemMeta', CLEAN_AX3000_MOVS_DOC_ID);
      const markerSnap = await getDocFromServer(markerRef);
      if (markerSnap.exists()) {
        return false;
      }

      const [productsSnap, ontSnap, movSnap] = await Promise.all([
        getDocs(collection(db, 'products')),
        getDocs(collection(db, 'ontUnits')),
        getDocs(collection(db, 'movements')),
      ]);

      const matchedProducts: Product[] = [];
      const matchedProductIds = new Set<string>();

      productsSnap.forEach((docSnap) => {
        const prod = docSnap.data() as Product;
        if (
          isAx3000Text(prod.name) ||
          isAx3000Text(prod.model) ||
          isAx3000Text(prod.sku) ||
          isAx3000Text(prod.id)
        ) {
          matchedProductIds.add(prod.id);
          matchedProducts.push(prod);
        }
      });

      const unitIdsToDelete: string[] = [];
      ontSnap.forEach((docSnap) => {
        const unit = docSnap.data() as ONTUnit;
        if (
          matchedProductIds.has(unit.productId) ||
          isAx3000Text(unit.productName) ||
          isAx3000Text(unit.model)
        ) {
          unitIdsToDelete.push(docSnap.id);
        }
      });

      const movIdsToDelete: string[] = [];
      movSnap.forEach((docSnap) => {
        const mov = docSnap.data() as Movement;
        if (
          mov.type === 'ENTRADA' &&
          (matchedProductIds.has(mov.productId) ||
            isAx3000Text(mov.productName) ||
            isAx3000Text(mov.productSku))
        ) {
          movIdsToDelete.push(docSnap.id);
        }
      });

      await deleteONTIdsBatch(unitIdsToDelete);
      await deleteMovementIdsBatch(movIdsToDelete);

      for (const prod of matchedProducts) {
        if (prod.stock !== 0) {
          try {
            await setDoc(
              doc(db, 'products', prod.id),
              sanitizeForFirestore({ ...prod, stock: 0 })
            );
          } catch (prodErr) {
            handleFirestoreError(prodErr, OperationType.WRITE, `products/${prod.id}`);
          }
        }
      }

      await setDoc(markerRef, {
        cleanStartVersion: CLEAN_AX3000_MOVS_DOC_ID,
        wipedAt: new Date().toISOString(),
      });

      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `systemMeta/${CLEAN_AX3000_MOVS_DOC_ID}`);
      return false;
    }
  })();

  try {
    return await cleanAx3000MovsInFlight;
  } finally {
    cleanAx3000MovsInFlight = null;
  }
}

async function deleteCollectionDocsInBatches(collectionName: string): Promise<number> {
  try {
    const snapshot = await getDocs(collection(db, collectionName));
    const docIds = snapshot.docs.map((d) => d.id);
    if (docIds.length === 0) return 0;

    const CHUNK_SIZE = 450;
    for (let i = 0; i < docIds.length; i += CHUNK_SIZE) {
      const chunk = docIds.slice(i, i + CHUNK_SIZE);
      try {
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, collectionName, id));
        }
        await batch.commit();
      } catch {
        for (const id of chunk) {
          try {
            await deleteDoc(doc(db, collectionName, id));
          } catch (docErr) {
            handleFirestoreError(docErr, OperationType.DELETE, `${collectionName}/${id}`);
          }
        }
      }
    }
    return docIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionName);
    throw error;
  }
}

/**
 * Elimina todos los pagos de internet (pagados, adelantados y pendientes/abonos)
 * y todos los clientes registrados en Firestore para comenzar desde cero.
 */
export async function clearAllInternetPaymentsAndCustomersFromCloud(): Promise<{
  deletedPayments: number;
  deletedCustomers: number;
}> {
  const [deletedPayments, deletedCustomers] = await Promise.all([
    deleteCollectionDocsInBatches('internetPayments'),
    deleteCollectionDocsInBatches('customers'),
  ]);
  return { deletedPayments, deletedCustomers };
}

const CLEAN_INTERNET_TEST_DATA_DOC_ID = 'clean_internet_clients_payments_20261202_v1';
let cleanInternetTestDataInFlight: Promise<{
  wiped: boolean;
  deletedPayments: number;
  deletedCustomers: number;
}> | null = null;

/**
 * Limpieza única en Firestore de los pagos de internet (pagados, adelantados y pendientes)
 * y clientes de prueba para permitir comenzar a cargar datos reales desde cero.
 */
export async function ensureClearInternetPaymentsAndCustomersOnce(): Promise<{
  wiped: boolean;
  deletedPayments: number;
  deletedCustomers: number;
}> {
  if (cleanInternetTestDataInFlight) {
    return cleanInternetTestDataInFlight;
  }

  cleanInternetTestDataInFlight = (async () => {
    try {
      const markerRef = doc(db, 'systemMeta', CLEAN_INTERNET_TEST_DATA_DOC_ID);
      const markerSnap = await getDocFromServer(markerRef);
      if (markerSnap.exists()) {
        return { wiped: false, deletedPayments: 0, deletedCustomers: 0 };
      }

      const { deletedPayments, deletedCustomers } =
        await clearAllInternetPaymentsAndCustomersFromCloud();

      await setDoc(markerRef, {
        cleanStartVersion: CLEAN_INTERNET_TEST_DATA_DOC_ID,
        wipedAt: new Date().toISOString(),
      });

      return { wiped: true, deletedPayments, deletedCustomers };
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `systemMeta/${CLEAN_INTERNET_TEST_DATA_DOC_ID}`
      );
      return { wiped: false, deletedPayments: 0, deletedCustomers: 0 };
    }
  })();

  try {
    return await cleanInternetTestDataInFlight;
  } finally {
    cleanInternetTestDataInFlight = null;
  }
}

const CLEAN_PENDING_CUSTOMERS_DOC_ID = 'clean_pending_customers_20261203_v1';
let cleanPendingCustomersInFlight: Promise<{
  cleaned: boolean;
  deletedCustomers: number;
  deletedCustomerIds: string[];
}> | null = null;

/**
 * Limpieza única en Firestore de todos los clientes pendientes (sin pagos ni movimientos)
 * conservando intactos todos los clientes pagados, adelantados, por convenio o con ventas/órdenes.
 */
export async function ensureDeletePendingCustomersOnce(): Promise<{
  cleaned: boolean;
  deletedCustomers: number;
  deletedCustomerIds: string[];
}> {
  if (cleanPendingCustomersInFlight) {
    return cleanPendingCustomersInFlight;
  }

  cleanPendingCustomersInFlight = (async () => {
    try {
      const markerRef = doc(db, 'systemMeta', CLEAN_PENDING_CUSTOMERS_DOC_ID);
      const markerSnap = await getDocFromServer(markerRef);
      if (markerSnap.exists()) {
        return { cleaned: false, deletedCustomers: 0, deletedCustomerIds: [] };
      }

      const [customersSnap, paymentsSnap, salesSnap, ordersSnap, warrantiesSnap] =
        await Promise.all([
          getDocs(collection(db, 'customers')),
          getDocs(collection(db, 'internetPayments')),
          getDocs(collection(db, 'sales')),
          getDocs(collection(db, 'installationOrders')),
          getDocs(collection(db, 'warrantyReturns')),
        ]);

      const normDoc = (v: unknown): string =>
        typeof v === 'string' ? v.trim().toUpperCase() : '';

      const protectedCustomerIds = new Set<string>();
      const protectedDocs = new Set<string>();

      paymentsSnap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (typeof data.customerId === 'string' && data.customerId.trim()) {
          protectedCustomerIds.add(data.customerId.trim());
        }
        const docKey = normDoc(data.customerIdDoc);
        if (docKey) protectedDocs.add(docKey);
      });

      const registerCustomerInfoDocs = (snap: typeof salesSnap) => {
        snap.forEach((d) => {
          const data = d.data() as Record<string, unknown>;
          const custObj = data.customer as Record<string, unknown> | undefined;
          const docKey = normDoc(custObj?.idDoc);
          if (docKey) protectedDocs.add(docKey);
        });
      };

      registerCustomerInfoDocs(salesSnap);
      registerCustomerInfoDocs(ordersSnap);
      registerCustomerInfoDocs(warrantiesSnap);

      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const docsToDelete: Array<{ id: string; ref: ReturnType<typeof doc> }> = [];
      customersSnap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const cid = d.id;
        const cDoc = normDoc(data.idDoc);
        const lastPaidMonth = typeof data.lastPaidMonth === 'string' ? data.lastPaidMonth : '';
        const isAgreement = Boolean(data.isAgreement);

        const isProtected =
          protectedCustomerIds.has(cid) ||
          (cDoc !== '' && protectedDocs.has(cDoc)) ||
          (lastPaidMonth !== '' && lastPaidMonth >= currentMonth) ||
          isAgreement;

        if (!isProtected) {
          docsToDelete.push({ id: cid, ref: d.ref });
        }
      });

      const CHUNK = 400;
      for (let i = 0; i < docsToDelete.length; i += CHUNK) {
        const batch = writeBatch(db);
        const slice = docsToDelete.slice(i, i + CHUNK);
        for (const item of slice) {
          batch.delete(item.ref);
        }
        await batch.commit();
      }

      await setDoc(markerRef, {
        cleanStartVersion: CLEAN_PENDING_CUSTOMERS_DOC_ID,
        wipedAt: new Date().toISOString(),
      });

      return {
        cleaned: true,
        deletedCustomers: docsToDelete.length,
        deletedCustomerIds: docsToDelete.map((x) => x.id),
      };
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `systemMeta/${CLEAN_PENDING_CUSTOMERS_DOC_ID}`
      );
      return { cleaned: false, deletedCustomers: 0, deletedCustomerIds: [] };
    }
  })();

  try {
    return await cleanPendingCustomersInFlight;
  } finally {
    cleanPendingCustomersInFlight = null;
  }
}



