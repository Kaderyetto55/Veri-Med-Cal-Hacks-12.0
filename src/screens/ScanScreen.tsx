import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Alert,
    Dimensions,
    ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { StackNavigationProp } from '@react-navigation/stack';
import { MainTabParamList } from '../navigation/AppNavigator';
import { RootStackParamList } from '../navigation/AppNavigator';
import { inferenceService } from '../services/inferenceService';
import * as ImagePicker from 'expo-image-picker';

type ScanScreenNavigationProp = BottomTabNavigationProp<MainTabParamList, 'Scan'> &
    StackNavigationProp<RootStackParamList>;

interface Props {
    navigation: ScanScreenNavigationProp;
}

const { width, height } = Dimensions.get('window');

export default function ScanScreen({ navigation }: Props) {
    const [permission, requestPermission] = useCameraPermissions();
    const [cameraType, setCameraType] = useState<'back' | 'front'>('back');
    const [isScanning, setIsScanning] = useState(false);
    const [scanMode, setScanMode] = useState<'packaging' | 'pill' | 'batch_code' | 'auto'>('auto');
    const [inferenceStatus, setInferenceStatus] = useState<'idle' | 'analyzing' | 'complete' | 'error'>('idle');
    const [hasModel, setHasModel] = useState(false);
    const cameraRef = useRef<CameraView>(null);
    const pickImageFromGallery = async () => {
        // Request media library permissions
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (permissionResult.granted === false) {
            Alert.alert('Permission Required', 'Permission to access camera roll is required!');
            return;
        }

        // Launch image library
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 1,
        });

        if (!result.canceled) {
            // Process the selected image
            const { uri } = result.assets[0];
            await runScan(async () => uri);
        }
    };

    // Every photo, from the camera or the gallery, goes through here.
    const analyzePhoto = async (imageUri: string) => {
        const actualScanMode = scanMode === 'auto' ? 'packaging' : scanMode;
        const result = await inferenceService.analyzeMedicine(imageUri, actualScanMode);

        setInferenceStatus('complete');
        navigation.navigate('Results', {
            scanResult: {
                medicine: {
                    id: Date.now().toString(),
                    name: 'Not identified',
                    manufacturer: 'Not identified',
                    batchCode: 'Not read',
                    expiryDate: 'Not read',
                    detectedAt: new Date(),
                },
                verdict: result.verdict,
                confidence: result.confidence,
                analysisDetails: {
                    packagingScore: result.individualScores.packaging,
                    pillScore: result.individualScores.pill,
                    batchCodeScore: result.individualScores.batchCode,
                    processingTime: result.processingTime,
                    modelVersions: result.modelVersions,
                },
                recommendations: result.reasoning,
                timestamp: new Date().toISOString(),
                imageUri,
            },
        });
    };

    const runScan = async (getPhoto: () => Promise<string | undefined>) => {
        setIsScanning(true);
        setInferenceStatus('analyzing');
        try {
            const uri = await getPhoto();
            if (!uri) throw new Error('No photo was taken');
            await analyzePhoto(uri);
        } catch (error) {
            console.error('Scan failed:', error);
            setInferenceStatus('error');
            Alert.alert('Scan failed', 'The photo could not be checked. Please try again.');
        } finally {
            setIsScanning(false);
        }
    };

    // Initialize inference service
    useEffect(() => {
        initializeInference();
    }, []);

    const initializeInference = async () => {
        try {
            await inferenceService.initialize();
            const status = await inferenceService.getStatus();
            setHasModel(Object.values(status.modelsLoaded).some(Boolean));
            console.log('Inference service status:', status);
        } catch (error) {
            console.error('Failed to initialize inference service:', error);
            Alert.alert('Error', 'Scanning could not start. Please reopen the app.');
        }
    };

    const handleScan = async () => {
        const camera = cameraRef.current;
        if (!camera) return;
        await runScan(async () => (await camera.takePictureAsync())?.uri);
    };

    const toggleCameraType = () => {
        setCameraType(current =>
            current === 'back' ? 'front' : 'back'
        );
    };

    const ModeButton = ({ mode, title, icon }: {
        mode: 'packaging' | 'pill' | 'batch_code' | 'auto';
        title: string;
        icon: string;
    }) => (
        <TouchableOpacity
            style={[
                styles.modeButton,
                scanMode === mode && styles.modeButtonActive
            ]}
            onPress={() => setScanMode(mode)}
        >
            <Text style={[
                styles.modeButtonText,
                scanMode === mode && styles.modeButtonTextActive
            ]}>
                {title}
            </Text>
        </TouchableOpacity>
    );

    if (!permission) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#2E7D32" />
                <Text style={styles.loadingText}>Loading camera...</Text>
            </View>
        );
    }

    if (!permission.granted) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.errorText}>We need your permission to show the camera</Text>
                <TouchableOpacity style={styles.button} onPress={requestPermission}>
                    <Text style={styles.buttonText}>Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <CameraView
                style={styles.camera}
                facing={cameraType}
                ref={cameraRef}
            >
                <View style={styles.overlay}>
                    {/* Top Controls */}
                    <View style={styles.topControls}>
                        <TouchableOpacity style={styles.controlButton} onPress={toggleCameraType}>
                            <Text style={styles.controlButtonText}>Flip</Text>
                        </TouchableOpacity>
                        <Text style={styles.scanTitle}>Scan Medicine</Text>
                        <TouchableOpacity style={styles.controlButton}>
                            <Text style={styles.controlButtonText}>Help</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Scan Modes */}
                    <View style={styles.modeContainer}>
                        <ModeButton mode="auto" title="Auto" icon="scan" />
                        <ModeButton mode="packaging" title="Packaging" icon="cube" />
                        <ModeButton mode="pill" title="Pill" icon="medical" />
                        <ModeButton mode="batch_code" title="Batch Code" icon="barcode" />
                    </View>

                    {/* Scan Area */}
                    <View style={styles.scanArea}>
                        <View style={styles.scanFrame}>
                            <View style={styles.corner} />
                            <View style={[styles.corner, styles.cornerTopRight]} />
                            <View style={[styles.corner, styles.cornerBottomLeft]} />
                            <View style={[styles.corner, styles.cornerBottomRight]} />
                        </View>
                        <Text style={styles.scanInstructions}>
                            Position medicine within the frame
                        </Text>
                    </View>

                    {/* Inference Status */}
                    {inferenceStatus === 'analyzing' && (
                        <View style={styles.inferenceStatus}>
                            <ActivityIndicator size="small" color="#2E7D32" />
                            <Text style={styles.inferenceStatusText}>Checking photo...</Text>
                        </View>
                    )}

                    {inferenceStatus === 'error' && (
                        <View style={styles.inferenceError}>
                            <Text style={styles.inferenceErrorText}>The last photo could not be checked.</Text>
                        </View>
                    )}

                    {!hasModel && (
                        <View style={styles.inferenceWarning}>
                            <Text style={styles.inferenceWarningText}>Prototype: no detection model yet, so scans can’t give an answer.</Text>
                        </View>
                    )}

                    {/* Bottom Controls */}
                    <View style={styles.bottomControls}>
                        <TouchableOpacity style={styles.galleryButton} onPress={pickImageFromGallery}>
                            <Text style={styles.galleryButtonText}>Gallery</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.scanButton, isScanning && styles.scanButtonDisabled]}
                            onPress={handleScan}
                            disabled={isScanning}
                        >
                            {isScanning ? (
                                <ActivityIndicator size="large" color="white" />
                            ) : (
                                <View style={styles.scanButtonInner} />
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.flashButton}>
                            <Text style={styles.flashButtonText}>Flash</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </CameraView>
        </View>
    );
}

// ... rest of your styles remain the same


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 18,
    color: '#D32F2F',
    textAlign: 'center',
    marginBottom: 20,
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  controlButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  controlButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  scanTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modeContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  modeButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 4,
  },
  modeButtonActive: {
    backgroundColor: '#2E7D32',
  },
  modeButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  modeButtonTextActive: {
    color: 'white',
  },
  scanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  scanFrame: {
    width: width * 0.7,
    height: width * 0.7,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderLeftWidth: 3,
    borderTopWidth: 3,
    borderColor: '#2E7D32',
    top: 0,
    left: 0,
  },
  cornerTopRight: {
    borderLeftWidth: 0,
    borderRightWidth: 3,
    right: 0,
    left: 'auto',
  },
  cornerBottomLeft: {
    borderTopWidth: 0,
    borderBottomWidth: 3,
    bottom: 0,
    top: 'auto',
  },
  cornerBottomRight: {
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderRightWidth: 3,
    borderBottomWidth: 3,
    right: 0,
    bottom: 0,
    top: 'auto',
    left: 'auto',
  },
  scanInstructions: {
    color: 'white',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 40,
    paddingTop: 20,
  },
  galleryButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  galleryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  scanButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'white',
  },
  scanButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  scanButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2E7D32',
  },
  flashButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  flashButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  button: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  inferenceStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(46, 125, 50, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 20,
    marginTop: 10,
  },
  inferenceStatusText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  inferenceError: {
    backgroundColor: 'rgba(211, 47, 47, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 20,
    marginTop: 10,
  },
  inferenceErrorText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  inferenceWarning: {
    backgroundColor: 'rgba(255, 152, 0, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 20,
    marginTop: 10,
  },
  inferenceWarningText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

