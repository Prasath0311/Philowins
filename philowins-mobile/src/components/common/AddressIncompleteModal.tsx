import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SPACING } from '../../theme/tokens';

interface AddressIncompleteModalProps {
  visible: boolean;
  message?: string;
  onConfirm: () => void;
  onDismiss?: () => void;
}

export const AddressIncompleteModal: React.FC<AddressIncompleteModalProps> = ({
  visible,
  message = 'Your delivery address is incomplete. Please add or update your address to proceed.',
  onConfirm,
  onDismiss,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    onRequestClose={onDismiss ?? onConfirm}
  >
    <View style={styles.backdrop}>
      <LinearGradient
        colors={['#FFF2E6', '#FFD1AC']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <View style={styles.truckBadge}>
          <Ionicons name="car-sport" size={34} color="#EA580C" />
        </View>

        <Text style={styles.message}>{message}</Text>

        <TouchableOpacity
          onPress={onConfirm}
          style={styles.okButton}
          activeOpacity={0.85}
        >
          <Text style={styles.okText}>OK</Text>
        </TouchableOpacity>
      </LinearGradient>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    maxWidth: 410,
    borderRadius: 16,
    paddingHorizontal: 28,
    paddingVertical: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  truckBadge: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    color: '#4B5563',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 22,
  },
  okButton: {
    minWidth: 74,
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  okText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
  },
});
