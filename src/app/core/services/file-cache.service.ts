import { Injectable } from '@angular/core';

/**
 * Cached file metadata
 */
export interface CachedFile {
  id: string;
  url: string;
  fileName: string;
  blob: Blob;
  contentType: string;
  cachedAt: Date;
  expiresAt: Date;
}

/**
 * File cache service using IndexedDB
 * Caches downloaded files for faster access and offline viewing
 */
@Injectable({
  providedIn: 'root'
})
export class FileCacheService {
  private dbName = 'HRM_FileCache';
  private storeName = 'files';
  private db: IDBDatabase | null = null;
  private readonly CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
  private readonly MAX_CACHE_SIZE = 100 * 1024 * 1024; // 100 MB total

  constructor() {
    this.initializeDB();
  }

  /**
   * Initialize IndexedDB
   */
  private initializeDB(): void {
    const request = indexedDB.open(this.dbName, 1);

    request.onerror = () => {
      console.error('Failed to open IndexedDB');
    };

    request.onsuccess = () => {
      this.db = request.result;
      console.log('IndexedDB initialized for file caching');
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(this.storeName)) {
        const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
        store.createIndex('url', 'url', { unique: true });
        store.createIndex('cachedAt', 'cachedAt');
        console.log('IndexedDB object store created');
      }
    };
  }

  /**
   * Cache a downloaded file
   */
  async cacheFile(url: string, blob: Blob, fileName: string, contentType: string): Promise<void> {
    if (!this.db) {
      console.warn('IndexedDB not available, skipping cache');
      return;
    }

    try {
      // Check cache size before adding
      const totalSize = await this.getTotalCacheSize();
      if (totalSize + blob.size > this.MAX_CACHE_SIZE) {
        console.warn('Cache size limit exceeded, clearing old entries');
        await this.clearOldCache();
      }

      const cachedFile: CachedFile = {
        id: this.generateCacheId(url),
        url,
        fileName,
        blob,
        contentType,
        cachedAt: new Date(),
        expiresAt: new Date(Date.now() + this.CACHE_DURATION_MS)
      };

      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      store.put(cachedFile);

      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => {
          console.log(`File cached: ${fileName}`);
          resolve();
        };
        transaction.onerror = () => {
          console.error('Failed to cache file');
          reject(transaction.error);
        };
      });
    } catch (error) {
      console.error('Error caching file:', error);
    }
  }

  /**
   * Get cached file
   */
  async getCachedFile(url: string): Promise<CachedFile | null> {
    if (!this.db) {
      return null;
    }

    try {
      const id = this.generateCacheId(url);
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(id);

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          const file = request.result;
          if (file && new Date() < new Date(file.expiresAt)) {
            resolve(file);
          } else {
            // Cache expired, delete it
            if (file) {
              this.deleteCachedFile(url);
            }
            resolve(null);
          }
        };
        request.onerror = () => {
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('Error retrieving cached file:', error);
      return null;
    }
  }

  /**
   * Delete cached file
   */
  async deleteCachedFile(url: string): Promise<void> {
    if (!this.db) {
      return;
    }

    try {
      const id = this.generateCacheId(url);
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      store.delete(id);

      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => {
          console.log(`Cached file deleted: ${url}`);
          resolve();
        };
        transaction.onerror = () => {
          reject(transaction.error);
        };
      });
    } catch (error) {
      console.error('Error deleting cached file:', error);
    }
  }

  /**
   * Clear expired cache entries
   */
  private async clearOldCache(): Promise<void> {
    if (!this.db) {
      return;
    }

    try {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const index = store.index('cachedAt');
      const range = IDBKeyRange.upperBound(new Date());

      const request = index.openCursor(range);
      const now = new Date();

      return new Promise((resolve, reject) => {
        request.onsuccess = (event) => {
          const cursor = (event.target as IDBRequest).result;
          if (cursor) {
            const file = cursor.value;
            if (now > new Date(file.expiresAt)) {
              cursor.delete();
            }
            cursor.continue();
          } else {
            resolve();
          }
        };
        request.onerror = () => {
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('Error clearing old cache:', error);
    }
  }

  /**
   * Get total cache size
   */
  private async getTotalCacheSize(): Promise<number> {
    if (!this.db) {
      return 0;
    }

    try {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          const files = request.result as CachedFile[];
          const totalSize = files.reduce((sum, file) => sum + file.blob.size, 0);
          resolve(totalSize);
        };
        request.onerror = () => {
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('Error getting cache size:', error);
      return 0;
    }
  }

  /**
   * Clear all cache
   */
  async clearAllCache(): Promise<void> {
    if (!this.db) {
      return;
    }

    try {
      const transaction = this.db.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      store.clear();

      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => {
          console.log('All cached files cleared');
          resolve();
        };
        transaction.onerror = () => {
          reject(transaction.error);
        };
      });
    } catch (error) {
      console.error('Error clearing all cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{ count: number; totalSize: number; expiresAt: Date | null }> {
    if (!this.db) {
      return { count: 0, totalSize: 0, expiresAt: null };
    }

    try {
      const transaction = this.db.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          const files = request.result as CachedFile[];
          const totalSize = files.reduce((sum, file) => sum + file.blob.size, 0);
          const latestExpiry = files.length > 0
            ? new Date(Math.max(...files.map(f => new Date(f.expiresAt).getTime())))
            : null;

          resolve({
            count: files.length,
            totalSize,
            expiresAt: latestExpiry
          });
        };
        request.onerror = () => {
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return { count: 0, totalSize: 0, expiresAt: null };
    }
  }

  /**
   * Generate cache ID from URL
   */
  private generateCacheId(url: string): string {
    return `cache_${this.hashCode(url)}`;
  }

  /**
   * Simple hash function for URL
   */
  private hashCode(str: string): string {
    let hash = 0;
    if (str.length === 0) return hash.toString();
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Format bytes for display
   */
  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }
}
