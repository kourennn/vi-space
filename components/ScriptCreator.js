import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    TextInput,
    ScrollView,
    Image,
    Alert,
    Modal,
    ActivityIndicator
} from 'react-native';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import { X, Plus, Mic, Square, Play, Trash2, Save, Image as ImageIcon, RotateCcw } from 'lucide-react-native';

const THEME = {
    primary: '#00f2ff',
    secondary: '#bd00ff',
    bg: '#050510',
    surface: 'rgba(255,255,255,0.05)',
    text: '#ffffff',
    textMuted: 'rgba(255,255,255,0.4)',
    danger: '#ff4444'
};

export default function ScriptCreator({ visible, onClose, onSave, initialData }) {
    const [name, setName] = useState('');
    const [imageUri, setImageUri] = useState(null);
    const [lines, setLines] = useState([{ id: Date.now(), text: '', audioUri: null }]);
    const [recording, setRecording] = useState(null);
    const [recordingLineId, setRecordingLineId] = useState(null);
    const [playingLineId, setPlayingLineId] = useState(null);
    const [sound, setSound] = useState(null);

    useEffect(() => {
        if (visible) {
            if (initialData) {
                setName(initialData.name);
                setImageUri(initialData.imageUri);
                setLines(initialData.lines || []);
            } else {
                resetForm();
            }
        }
        return () => {
            if (sound) sound.unloadAsync();
            if (recording) recording.stopAndUnloadAsync();
        };
    }, [visible, initialData]);

    const resetForm = () => {
        setName('');
        setImageUri(null);
        setLines([{ id: Date.now(), text: '', audioUri: null }]);
        setRecording(null);
        setRecordingLineId(null);
        setPlayingLineId(null);
    };

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });
        if (!result.canceled) {
            setImageUri(result.assets[0].uri);
        }
    };

    const addLine = () => {
        setLines([...lines, { id: Date.now(), text: '', audioUri: null }]);
    };

    const updateLineText = (id, text) => {
        setLines(lines.map(l => l.id === id ? { ...l, text } : l));
    };

    const deleteLine = (id) => {
        if (lines.length === 1) return;
        setLines(lines.filter(l => l.id !== id));
    };

    const startRecording = async (lineId) => {
        try {
            const permission = await Audio.requestPermissionsAsync();
            if (permission.status !== 'granted') {
                Alert.alert('Permission needed', 'Microphone permission is required to record audio.');
                return;
            }

            await Audio.setAudioModeAsync({
                allowsRecordingIOS: true,
                playsInSilentModeIOS: true,
            });

            const { recording } = await Audio.Recording.createAsync(
                Audio.RecordingOptionsPresets.HIGH_QUALITY
            );
            setRecording(recording);
            setRecordingLineId(lineId);
        } catch (err) {
            console.error('Failed to start recording', err);
            Alert.alert('Error', 'Failed to start recording');
        }
    };

    const stopRecording = async (lineId) => {
        if (!recording) return;

        setRecording(null);
        setRecordingLineId(null);
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();

        setLines(lines.map(l => l.id === lineId ? { ...l, audioUri: uri } : l));
    };

    const playAudio = async (lineId, uri) => {
        try {
            if (sound) {
                await sound.unloadAsync();
                setSound(null);
                setPlayingLineId(null);
            }

            const { sound: newSound } = await Audio.Sound.createAsync({ uri });
            setSound(newSound);
            setPlayingLineId(lineId);

            newSound.setOnPlaybackStatusUpdate((status) => {
                if (status.didJustFinish) {
                    setPlayingLineId(null);
                }
            });

            await newSound.playAsync();
        } catch (error) {
            console.log('Error playing sound', error);
            Alert.alert('Error', 'Could not play audio');
        }
    };

    const handleSave = () => {
        if (!name.trim()) {
            Alert.alert('Missing Info', 'Please give your character a name.');
            return;
        }
        if (lines.some(l => !l.text.trim())) {
            Alert.alert('Missing Info', 'All lines must have text.');
            return;
        }

        onSave({
            id: initialData ? initialData.id : Date.now().toString(),
            name,
            imageUri,
            lines,
            isCustom: true
        });
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <X color="#fff" size={24} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{initialData ? 'Edit Script' : 'New Custom Script'}</Text>
                    <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                        <Save color="#000" size={20} />
                        <Text style={styles.saveBtnText}>SAVE</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content}>
                    <View style={styles.metaSection}>
                        <TouchableOpacity onPress={pickImage} style={styles.imagePicker}>
                            {imageUri ? (
                                <Image source={{ uri: imageUri }} style={styles.pickedImage} />
                            ) : (
                                <View style={styles.imagePlaceholder}>
                                    <ImageIcon color={THEME.primary} size={32} />
                                    <Text style={styles.imageText}>Add Photo</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                        <View style={styles.nameSection}>
                            <Text style={styles.label}>CHARACTER NAME</Text>
                            <TextInput
                                style={styles.nameInput}
                                value={name}
                                onChangeText={setName}
                                placeholder="e.g. Hero, Villain..."
                                placeholderTextColor={THEME.textMuted}
                            />
                        </View>
                    </View>

                    <Text style={styles.sectionTitle}>SCRIPT LINES</Text>

                    {lines.map((line, index) => (
                        <View key={line.id} style={styles.lineCard}>
                            <View style={styles.lineHeader}>
                                <Text style={styles.lineLabel}>LINE {index + 1}</Text>
                                <TouchableOpacity onPress={() => deleteLine(line.id)} disabled={lines.length === 1}>
                                    <Trash2 color={lines.length === 1 ? '#333' : THEME.danger} size={18} />
                                </TouchableOpacity>
                            </View>

                            <TextInput
                                style={styles.lineInput}
                                value={line.text}
                                onChangeText={(text) => updateLineText(line.id, text)}
                                placeholder="Type the dialogue here..."
                                placeholderTextColor={THEME.textMuted}
                                multiline
                            />

                            <View style={styles.audioControls}>
                                {recordingLineId === line.id ? (
                                    <TouchableOpacity style={styles.recordBtnActive} onPress={() => stopRecording(line.id)}>
                                        <Square color="#fff" fill="#fff" size={16} />
                                        <Text style={styles.recordText}>STOP RECORDING</Text>
                                    </TouchableOpacity>
                                ) : (
                                    <TouchableOpacity style={styles.recordBtn} onPress={() => startRecording(line.id)}>
                                        <Mic color={THEME.primary} size={18} />
                                        <Text style={styles.recordText}>{line.audioUri ? 'RE-RECORD' : 'RECORD MEDIA'}</Text>
                                    </TouchableOpacity>
                                )}

                                {line.audioUri && (
                                    <TouchableOpacity
                                        style={styles.playBtn}
                                        onPress={() => playAudio(line.id, line.audioUri)}
                                        disabled={recordingLineId !== null}
                                    >
                                        {playingLineId === line.id ? (
                                            <ActivityIndicator color={THEME.secondary} size="small" />
                                        ) : (
                                            <Play color={THEME.secondary} fill={THEME.secondary} size={20} />
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    ))}

                    <TouchableOpacity style={styles.addLineBtn} onPress={addLine}>
                        <Plus color="#000" size={24} />
                        <Text style={styles.addLineText}>ADD ANOTHER LINE</Text>
                    </TouchableOpacity>

                    <View style={{ height: 100 }} />
                </ScrollView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 50, paddingBottom: 20, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: THEME.surface },
    headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
    closeBtn: { padding: 10 },
    saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: THEME.primary, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
    saveBtnText: { color: '#000', fontWeight: '900', fontSize: 12 },
    content: { flex: 1, padding: 20 },
    metaSection: { flexDirection: 'row', gap: 20, marginBottom: 30 },
    imagePicker: { width: 100, height: 100, borderRadius: 20, overflow: 'hidden', backgroundColor: THEME.surface, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    pickedImage: { width: '100%', height: '100%' },
    imagePlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
    imageText: { color: THEME.primary, fontSize: 10, fontWeight: '700' },
    nameSection: { flex: 1, justifyContent: 'center' },
    label: { color: THEME.textMuted, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 8 },
    nameInput: { color: '#fff', fontSize: 18, fontWeight: '700', borderBottomWidth: 1, borderBottomColor: THEME.primary, paddingVertical: 8 },
    sectionTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 1, marginBottom: 15 },
    lineCard: { backgroundColor: '#111', borderRadius: 15, padding: 15, marginBottom: 15, borderLeftWidth: 3, borderLeftColor: THEME.storage || '#333' },
    lineHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    lineLabel: { color: '#555', fontSize: 10, fontWeight: '900' },
    lineInput: { color: '#fff', fontSize: 14, lineHeight: 20, marginBottom: 15, minHeight: 40 },
    audioControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    recordBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,242,255,0.1)', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    recordBtnActive: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ff4444', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
    recordText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    playBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(189,0,255,0.1)', justifyContent: 'center', alignItems: 'center' },
    addLineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#fff', padding: 15, borderRadius: 15, marginTop: 10 },
    addLineText: { color: '#000', fontWeight: '900', fontSize: 14 }
});
