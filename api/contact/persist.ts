/**
 * Persistence layer for contact inquiries.
 * Transforms API request/response to Table Storage entities and handles writes.
 */

import type { ContactRequest } from './types';
import { getStorageClient, getPartitionKeyFromDate, type InquiryEntity } from './storage';

export type PersistResult = {
  success: true;
  inquiryId: string;
  partitionKey: string;
  rowKey: string;
} | {
  success: false;
  error: string;
};

/**
 * The table is created on the first write of each warm instance. Cached as a
 * promise so concurrent invocations share one createTable round trip.
 */
let tableReady: Promise<void> | null = null;

const ensureTableReady = async (client: ReturnType<typeof getStorageClient>): Promise<void> => {
  if (!tableReady) {
    tableReady = client.ensureTableExists().catch((error) => {
      // Let the next invocation retry rather than caching a failure forever.
      tableReady = null;
      throw error;
    });
  }
  return tableReady;
};

/**
 * Create a table entity from a contact request.
 * Generates a unique ID and partition key for efficient queries.
 */
export const createInquiryEntity = (
  request: ContactRequest,
  sourceIp: string,
  createdAt: string,
): InquiryEntity => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const date = new Date(createdAt);
  const partitionKey = getPartitionKeyFromDate(date);

  return {
    partitionKey,
    rowKey: id,
    id,
    name: request.name,
    email: request.email,
    phone: request.phone,
    company: request.company,
    topic: request.topic,
    message: request.message,
    sourceIp,
    createdAt,
    status: 'pending_review',
  };
};

/**
 * Persist an inquiry to Table Storage.
 * Returns the inquiry ID on success.
 */
export const persistInquiry = async (
  request: ContactRequest,
  sourceIp: string,
  createdAt: string,
): Promise<PersistResult> => {
  try {
    const client = getStorageClient();
    const entity = createInquiryEntity(request, sourceIp, createdAt);

    // Table Storage will not auto-create the table; a missing table would 404
    // every write and silently drop the inquiry.
    await ensureTableReady(client);
    await client.createEntity(entity);

    return {
      success: true,
      inquiryId: entity.id,
      partitionKey: entity.partitionKey,
      rowKey: entity.rowKey,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    return {
      success: false,
      error: `Failed to persist inquiry: ${message}`,
    };
  }
};

/**
 * Update the status of a persisted inquiry.
 * Used by the notification pipeline to mark inquiries as delivered.
 */
export const updateInquiryStatus = async (
  partitionKey: string,
  rowKey: string,
  status: 'pending_review' | 'notified' | 'archived',
): Promise<PersistResult> => {
  try {
    const client = getStorageClient();
    await ensureTableReady(client);
    const entity = await client.getEntity(partitionKey, rowKey);

    if (!entity) {
      return { success: false, error: 'Inquiry not found' };
    }

    entity.status = status;
    await client.updateEntity(entity);

    return {
      success: true,
      inquiryId: entity.id,
      partitionKey: entity.partitionKey,
      rowKey: entity.rowKey,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    return {
      success: false,
      error: `Failed to update inquiry: ${message}`,
    };
  }
};
