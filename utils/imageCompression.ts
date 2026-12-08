/**
 * Image Compression Utility
 * Handles compression and optimization of images for API requests
 * Prevents timeout issues with large base64 images
 */

import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { SaveFormat } from 'expo-image-manipulator';

export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  compressionQuality?: number;
  maxSizeKB?: number;
}

const DEFAULT_OPTIONS: CompressionOptions = {
  maxWidth: 1200,
  maxHeight: 1200,
  compressionQuality: 0.7,
  maxSizeKB: 500,
};

/**
 * Compress a single image (base64 or file URI)
 * @param imageUri - Image URI or base64 string
 * @param options - Compression options
 * @returns Compressed base64 string
 */
export async function compressImage(
  imageUri: string,
  options: CompressionOptions = DEFAULT_OPTIONS
): Promise<string> {
  try {
    const finalOptions = { ...DEFAULT_OPTIONS, ...options };

    // Early return if already base64 and small
    if (imageUri.startsWith('data:image/')) {
      const base64Data = imageUri.split(',')[1];
      if (!base64Data) return imageUri;
      const sizeKB = (base64Data.length * 0.75) / 1024;

      if (sizeKB < (finalOptions.maxSizeKB || 500) / 2) {
        console.log(
          `✅ Image déjà petit (${sizeKB.toFixed(1)}KB), pas de compression nécessaire`
        );
        return imageUri;
      }
    }

    // Convert base64 to file if needed
    let workingUri = imageUri;
    if (imageUri.startsWith('data:image/')) {
      const base64 = imageUri.split(',')[1];
      if (!base64) return imageUri;
      const fileName = `img_${Date.now()}.jpg`;
      const filePath = `${FileSystem.cacheDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      workingUri = filePath;
    }

    console.log(`📦 Compression de l'image: ${workingUri}`);

    // Step 1: Resize if needed
    const resized = await ImageManipulator.manipulateAsync(
      workingUri,
      [
        {
          resize: {
            width: finalOptions.maxWidth || 1200,
            height: finalOptions.maxHeight || 1200,
          },
        },
      ],
      { compress: finalOptions.compressionQuality || 0.7, format: SaveFormat.JPEG }
    );

    console.log(`✅ Image redimensionnée: ${resized.uri}`);

    // Step 2: Convert to base64
    const base64String = await FileSystem.readAsStringAsync(resized.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const compressedDataUrl = `data:image/jpeg;base64,${base64String}`;
    const sizeKB = (base64String.length * 0.75) / 1024;

    console.log(
      `✅ Compression terminée: ${sizeKB.toFixed(1)}KB (qualité: ${(finalOptions.compressionQuality || 0.7) * 100}%)`
    );

    // Cleanup
    try {
      await FileSystem.deleteAsync(resized.uri, { idempotent: true });
      if (
        workingUri !== imageUri &&
        FileSystem.cacheDirectory &&
        workingUri.startsWith(FileSystem.cacheDirectory)
      ) {
        await FileSystem.deleteAsync(workingUri, { idempotent: true });
      }
    } catch (e) {
      console.log('⚠️ Impossible de nettoyer les fichiers temporaires');
    }

    return compressedDataUrl;
  } catch (error) {
    console.error('❌ Erreur compression image:', error);
    // Return original if compression fails
    return imageUri;
  }
}

/**
 * Compress multiple images in parallel with optimized settings
 * @param imageUris - Array of image URIs or base64 strings
 * @param options - Compression options
 * @returns Array of compressed base64 strings
 */
export async function compressImages(
  imageUris: string[],
  options: CompressionOptions = DEFAULT_OPTIONS
): Promise<string[]> {
  if (!imageUris || imageUris.length === 0) {
    return [];
  }

  console.log(`📸 Compression de ${imageUris.length} image(s)...`);

  try {
    // Compress in parallel with Promise.all
    const compressed = await Promise.all(
      imageUris.map((uri) => {
        // Slightly reduce quality for later images to balance size
        const quality = Math.max(0.5, (options.compressionQuality || 0.7) - 0.05);
        return compressImage(uri, { ...options, compressionQuality: quality });
      })
    );

    const totalSize = compressed.reduce((sum, img) => {
      const base64 = img.split(',')[1] || '';
      return sum + (base64.length * 0.75) / 1024;
    }, 0);

    console.log(`✅ Toutes les images compressées: ${totalSize.toFixed(1)}KB total`);

    return compressed;
  } catch (error) {
    console.error('❌ Erreur compression images:', error);
    return imageUris; // Return original on failure
  }
}

/**
 * Get estimated bandwidth for image payload
 * @param images - Array of base64 images
 * @returns Size in KB
 */
export function getEstimatedSize(images: string[]): number {
  return images.reduce((sum, img) => {
    const parts = img.split(',');
    const base64 = parts.length > 1 ? parts[1] : img;
    return sum + ((base64 || '').length * 0.75) / 1024;
  }, 0);
}

/**
 * Should compress based on image size
 * @param sizeKB - Size in KB
 * @returns true if should compress
 */
export function shouldCompress(sizeKB: number): boolean {
  return sizeKB > 250; // Compress if > 250KB
}

/**
 * Batch compress images for update request
 * Only compresses if total size exceeds threshold
 */
export async function compressImagesForUpdate(
  imageUris: string[],
  threshold: number = 2000 // 2MB threshold
): Promise<string[]> {
  if (!imageUris || imageUris.length === 0) {
    return [];
  }

  const totalSize = getEstimatedSize(imageUris);

  if (totalSize > threshold) {
    console.log(
      `⚠️ Payload trop volumineux (${totalSize.toFixed(1)}KB > ${threshold}KB), compression appliquée...`
    );

    return compressImages(imageUris, {
      maxWidth: 1000,
      maxHeight: 1000,
      compressionQuality: 0.65,
    });
  }

  console.log(
    `✅ Payload acceptable (${totalSize.toFixed(1)}KB < ${threshold}KB), pas de compression`
  );

  return imageUris;
}
