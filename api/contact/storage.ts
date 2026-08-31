/**
 * Azure Table Storage integration for contact inquiries.
 * Provides a minimal abstraction over the Table Storage SDK.
 *
 * Connection string format:
 * DefaultEndpointsProtocol=https;AccountName=<name>;AccountKey=<key>;EndpointSuffix=core.windows.net
 *
 * Environment variables:
 * - STORAGE_CONNECTION_STRING: Full connection string (preferred)
 * - STORAGE_ACCOUNT_NAME and STORAGE_ACCOUNT_KEY: Alternative split values
 */

/**
 * Table entity structure for persisted inquiries.
 * Table Storage requires PartitionKey and RowKey.
 * We use a composite key: PartitionKey=YYYY-MM, RowKey=timestamp-hash
 */
export interface InquiryEntity {
  PartitionKey: string; // YYYY-MM (year-month for query efficiency)
  RowKey: string; // timestamp-uuid (unique identifier)
  id: string; // Inquiry ID (mirrors RowKey)
  name: string;
  email: string;
  phone: string;
  company: string;
  topic: string;
  message: string;
  sourceIp: string;
  createdAt: string; // ISO timestamp
  status: 'pending_review' | 'notified' | 'archived'; // Workflow status
}

/**
 * Get the connection string from environment variables.
 * Falls back to development defaults if running locally.
 */
export const getStorageConnectionString = (): string => {
  if (process.env.STORAGE_CONNECTION_STRING) {
    return process.env.STORAGE_CONNECTION_STRING;
  }

  // Alternative: construct from split values
  if (process.env.STORAGE_ACCOUNT_NAME && process.env.STORAGE_ACCOUNT_KEY) {
    return (
      `DefaultEndpointsProtocol=https;` +
      `AccountName=${process.env.STORAGE_ACCOUNT_NAME};` +
      `AccountKey=${process.env.STORAGE_ACCOUNT_KEY};` +
      `EndpointSuffix=core.windows.net`
    );
  }

  // Development fallback (will not work in production)
  if (process.env.NODE_ENV === 'development') {
    return 'DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://127.0.0.1:10000/devstoreaccount1;TableEndpoint=http://127.0.0.1:10002/devstoreaccount1;QueueEndpoint=http://127.0.0.1:10001/devstoreaccount1;';
  }

  throw new Error(
    'Storage connection string is not configured. ' +
    'Set STORAGE_CONNECTION_STRING or STORAGE_ACCOUNT_NAME + STORAGE_ACCOUNT_KEY environment variables.',
  );
};

/**
 * Get the table name for contact inquiries.
 * Table names must be alphanumeric, 3-63 characters.
 */
export const getTableName = (): string => {
  return process.env.CONTACT_TABLE_NAME || 'ContactInquiries';
};

/**
 * Convert an inquiry ID to a partition key (YYYY-MM format).
 * Enables efficient range queries by month.
 */
export const getPartitionKeyFromDate = (date: Date = new Date()): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

/**
 * Mock storage client (implements a subset of @azure/data-tables interface).
 * In production, replace with actual TableClient from @azure/data-tables.
 */
export interface TableStorageClient {
  createEntity(entity: InquiryEntity): Promise<void>;
  getEntity(partitionKey: string, rowKey: string): Promise<InquiryEntity | null>;
  updateEntity(entity: InquiryEntity): Promise<void>;
}

/**
 * Create an in-memory mock storage client for development/testing.
 * In production, use @azure/data-tables.TableClient with a real connection string.
 */
export const createMockStorageClient = (): TableStorageClient => {
  const store = new Map<string, Map<string, InquiryEntity>>();

  return {
    async createEntity(entity: InquiryEntity) {
      if (!store.has(entity.PartitionKey)) {
        store.set(entity.PartitionKey, new Map());
      }
      store.get(entity.PartitionKey)!.set(entity.RowKey, entity);
    },

    async getEntity(partitionKey: string, rowKey: string) {
      return store.get(partitionKey)?.get(rowKey) ?? null;
    },

    async updateEntity(entity: InquiryEntity) {
      if (!store.has(entity.PartitionKey)) {
        store.set(entity.PartitionKey, new Map());
      }
      store.get(entity.PartitionKey)!.set(entity.RowKey, entity);
    },
  };
};

/**
 * Singleton instance of the storage client.
 * In a serverless function, this is initialized once per warm instance.
 */
let storageClientInstance: TableStorageClient | null = null;

/**
 * Get or create the storage client.
 * Lazy-loads to avoid errors during testing if storage is not needed.
 */
export const getStorageClient = (): TableStorageClient => {
  if (storageClientInstance) {
    return storageClientInstance;
  }

  // For now, use mock client. In production deployment task,
  // replace with real @azure/data-tables.TableClient
  storageClientInstance = createMockStorageClient();
  return storageClientInstance;
};

/**
 * Reset storage client (for testing only).
 */
export const resetStorageClient = (): void => {
  storageClientInstance = null;
};
