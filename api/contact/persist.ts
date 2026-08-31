/**
 * Persistence layer for contact inquiries.
 * Transforms API request/response to Table Storage entities and handles writes.
 */

import type { ContactRequest } from './types';
import { getStorageClient, getTableName, getPartitionKeyFromDate, type InquiryEntity } from './storage';

export interface PersistResult {
  success: true;
  inquiryId: string;
} | {
  success: false;
  error: string;
}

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
    PartitionKey: partitionKey,
    RowKey: id,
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
    const tableName = getTableName();
    const entity = createInquiryEntity(request, sourceIp, createdAt);

    // Create the entity in table storage
    await client.createEntity(entity);

    return {
      success: true,
      inquiryId: entity.id,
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
    const entity = await client.getEntity(partitionKey, rowKey);

    if (!entity) {
      return { success: false, error: 'Inquiry not found' };
    }

    entity.status = status;
    await client.updateEntity(entity);

    return {
      success: true,
      inquiryId: entity.id,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    return {
      success: false,
      error: `Failed to update inquiry: ${message}`,
    };
  }
};
