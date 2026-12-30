import * as ImagePicker from 'expo-image-picker';
import { sellerApi } from '../api/endpoints';
import type { SellerProfilePhotoResponse } from '../types/api.types';
import { showAlert } from './alert';

export async function pickAndUploadSellerPhoto(): Promise<SellerProfilePhotoResponse | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    showAlert(
      'Permission Required',
      'Please allow photo library access to upload your seller profile photo.'
    );
    return null;
  }

  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });

  if (res.canceled || !res.assets[0]) {
    return null;
  }

  const asset = res.assets[0];
  return sellerApi.uploadProfilePhoto(
    asset.uri,
    asset.mimeType || 'image/jpeg',
    asset.fileName || undefined
  );
}
