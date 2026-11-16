import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  CategoryInfo,
  CustomerRecord,
  DailyCashRecord,
  DefectCategoryInfo,
  Movement,
  ONTUnit,
  OperatorUser,
  Product,
  SaleInvoice,
  Supplier,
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as Product);
    }
    return null;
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
  for (const unit of units) {
    await saveONTUnitToCloud(unit);
  }
}

export async function deleteONTUnitFromCloud(unitId: string): Promise<void> {
  const path = `ontUnits/${unitId}`;
  try {
    await deleteDoc(doc(db, 'ontUnits', unitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchONTUnitsFromCloud(): Promise<ONTUnit[] | null> {
  const path = 'ontUnits';
  try {
    const snapshot = await getDocs(collection(db, 'ontUnits'));
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as ONTUnit);
    }
    return null;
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
    if (!snapshot.empty) {
      const movs = snapshot.docs.map((docSnap) => docSnap.data() as Movement);
      // Sort newest first
      return movs.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }
    return null;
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as Supplier);
    }
    return null;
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
  }
}

export async function fetchDailyCashFromCloud(): Promise<DailyCashRecord[] | null> {
  const path = 'dailyCash';
  try {
    const snapshot = await getDocs(collection(db, 'dailyCash'));
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as DailyCashRecord);
    }
    return null;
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
      onUpdate(items);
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as OperatorUser);
    }
    return null;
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
    if (!snapshot.empty) {
      const sales = snapshot.docs.map((docSnap) => docSnap.data() as SaleInvoice);
      // Sort newest first
      return sales.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }
    return null;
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as CustomerRecord);
    }
    return null;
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
    if (!snapshot.empty) {
      const items = snapshot.docs.map((docSnap) => docSnap.data() as WarrantyReturn);
      return items.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }
    return null;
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as CategoryInfo);
    }
    return null;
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
    if (!snapshot.empty) {
      return snapshot.docs.map((docSnap) => docSnap.data() as DefectCategoryInfo);
    }
    return null;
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
