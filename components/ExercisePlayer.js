import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    Animated,
    Easing,
    ScrollView
} from 'react-native';
import { X, Play, Pause, RotateCcw } from 'lucide-react-native';
import Svg, { Circle, Path, G } from 'react-native-svg';
import { Audio } from 'expo-av';

const { width, height } = Dimensions.get('window');

const THEME = {
    primary: '#00f2ff',
    secondary: '#bd00ff',
    bg: '#050510',
    surface: '#111',
    text: '#ffffff',
    textMuted: 'rgba(255,255,255,0.4)',
};

// --- DYNAMIC SVG VISUALS ---

const LipTrillVisual = ({ active }) => {
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (active) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(anim, { toValue: 1, duration: 150, easing: Easing.linear, useNativeDriver: true }),
                    Animated.timing(anim, { toValue: 0, duration: 150, easing: Easing.linear, useNativeDriver: true })
                ])
            ).start();
        } else {
            anim.setValue(0);
        }
    }, [active]);

    const scaleY = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.2]
    });

    return (
        <View style={styles.visualContainer}>
            <Animated.View style={{ transform: [{ scaleY }] }}>
                <Svg width="120" height="80" viewBox="0 0 120 80">
                    <Path
                        d="M10,40 Q60,10 110,40 Q60,70 10,40 Z"
                        fill="none"
                        stroke={THEME.primary}
                        strokeWidth="4"
                    />
                    <Path
                        d="M30,40 Q60,35 90,40"
                        fill="none"
                        stroke={THEME.primary}
                        strokeWidth="2"
                        opacity="0.5"
                    />
                </Svg>
            </Animated.View>
            <Text style={styles.visualLabel}>Lip Vibration</Text>
        </View>
    );
};

const HummingVisual = ({ active }) => {
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (active) {
            Animated.loop(
                Animated.timing(anim, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true })
            ).start();
        }
    }, [active]);

    const opacity = anim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.2, 1, 0.2]
    });

    return (
        <View style={styles.visualContainer}>
            <Svg width="120" height="120" viewBox="0 0 120 120">
                <Circle cx="60" cy="60" r="20" fill={THEME.primary} opacity="0.8" />
                <AnimatedCircle cx="60" cy="60" r="40" stroke={THEME.primary} strokeWidth="2" fill="none" opacity={opacity} />
                <AnimatedCircle cx="60" cy="60" r="55" stroke={THEME.primary} strokeWidth="1" fill="none" opacity={opacity} />
            </Svg>
            <Text style={styles.visualLabel}>Forward Resonance</Text>
        </View>
    );
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const ResonanceElevatorVisual = ({ active }) => {
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (active) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(anim, { toValue: 1, duration: 3000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                    Animated.timing(anim, { toValue: 0, duration: 3000, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
                ])
            ).start();
        }
    }, [active]);

    const translateY = anim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [40, 0, -40] // Movement between Chest, Mask, Head
    });

    return (
        <View style={styles.visualContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ justifyContent: 'space-between', height: 150, paddingVertical: 15, marginRight: 10 }}>
                    <Text style={styles.elevatorLabel}>HEAD</Text>
                    <Text style={styles.elevatorLabel}>MASK</Text>
                    <Text style={styles.elevatorLabel}>CHEST</Text>
                </View>
                <Svg width="100" height="150" viewBox="0 0 100 150">
                    <Path d="M50,20 L50,130" stroke="#222" strokeWidth="2" strokeDasharray="4 4" />
                    <Circle cx="50" cy="30" r="4" fill={THEME.textMuted} />
                    <Circle cx="50" cy="75" r="4" fill={THEME.textMuted} />
                    <Circle cx="50" cy="120" r="4" fill={THEME.textMuted} />
                    <AnimatedG style={{ transform: [{ translateY }] }}>
                        <Circle cx="50" cy="75" r="12" fill={THEME.secondary} />
                        <Circle cx="50" cy="75" r="20" stroke={THEME.secondary} strokeWidth="1" opacity="0.3" />
                    </AnimatedG>
                </Svg>
            </View>
            <Text style={styles.visualLabel}>Resonance Shift</Text>
        </View>
    );
};

const VowelModifiersVisual = ({ active }) => {
    const anim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (active) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(anim, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                    Animated.timing(anim, { toValue: 0, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true })
                ])
            ).start();
        }
    }, [active]);

    const scaleX = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
    const scaleY = anim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] });

    return (
        <View style={styles.visualContainer}>
            <Animated.View style={{ transform: [{ scaleX }, { scaleY }] }}>
                <Svg width="120" height="120" viewBox="0 0 120 120">
                    <Circle cx="60" cy="60" r="40" stroke={THEME.primary} strokeWidth="4" fill="none" />
                </Svg>
            </Animated.View>
            <Text style={styles.visualLabel}>Mouth Shaping</Text>
        </View>
    );
};

const ArticulationSprintsVisual = ({ active }) => {
    const anims = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;

    useEffect(() => {
        if (active) {
            const createAnim = (a, delay) => {
                Animated.loop(
                    Animated.sequence([
                        Animated.delay(delay),
                        Animated.timing(a, { toValue: 1, duration: 200, useNativeDriver: false }), // Height doesn't support native driver
                        Animated.timing(a, { toValue: 0, duration: 200, useNativeDriver: false })
                    ])
                ).start();
            };
            anims.forEach((a, i) => createAnim(a, i * 150));
        }
    }, [active]);

    return (
        <View style={styles.visualContainer}>
            <View style={{ flexDirection: 'row', gap: 8, height: 60, alignItems: 'flex-end' }}>
                {anims.map((a, i) => (
                    <Animated.View key={i} style={{
                        width: 12,
                        backgroundColor: THEME.primary,
                        borderRadius: 6,
                        height: a.interpolate({ inputRange: [0, 1], outputRange: [10, 50] })
                    }} />
                ))}
            </View>
            <Text style={styles.visualLabel}>Sharp Articulation</Text>
        </View>
    );
};

const AnimatedG = Animated.createAnimatedComponent(G);

// --- MAIN PLAYER COMPONENT ---

export default function ExercisePlayer({ exercise, onClose }) {
    const [timeLeft, setTimeLeft] = useState(120); // 2 minutes
    const [isActive, setIsActive] = useState(false);
    const timerRef = useRef(null);
    const chimeRef = useRef(null);

    useEffect(() => {
        if (isActive && timeLeft > 0) {
            timerRef.current = setInterval(() => {
                setTimeLeft(prev => prev - 1);
            }, 1000);
        } else if (timeLeft === 0) {
            setIsActive(false);
            playChime('finish');
        }
        return () => clearInterval(timerRef.current);
    }, [isActive, timeLeft]);

    // Audio cues
    const playChime = async (type) => {
        // In a real app we'd load actual assets. For now we use standard alerts or system sounds if available.
        // Since we are in a sandbox, we'll simulate the audio logic.
        console.log(`Audio Cue: ${type}`);
    };

    const toggleTimer = () => {
        if (!isActive && timeLeft === 120) playChime('start');
        setIsActive(!isActive);
    };

    const resetTimer = () => {
        setIsActive(false);
        setTimeLeft(120);
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    const progress = (120 - timeLeft) / 120;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                    <X color="#fff" size={24} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{exercise.title}</Text>
            </View>


            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* Dynamic Visual Section */}
                <View style={styles.visualSection}>
                    {exercise.id === 1 && <LipTrillVisual active={isActive} />}
                    {exercise.id === 2 && <HummingVisual active={isActive} />}
                    {exercise.id === 3 && <ResonanceElevatorVisual active={isActive} />}
                    {exercise.id === 4 && <VowelModifiersVisual active={isActive} />}
                    {exercise.id === 5 && <ArticulationSprintsVisual active={isActive} />}
                    {exercise.id > 5 && (
                        <View style={styles.placeholderVisual}>
                            <Text style={{ color: THEME.textMuted }}>Instructional Visual</Text>
                        </View>
                    )}
                </View>

                {/* Timer Section */}
                <View style={styles.timerWrap}>
                    <Svg width="220" height="220" viewBox="0 0 220 220">
                        <Circle
                            cx="110"
                            cy="110"
                            r="100"
                            stroke="#222"
                            strokeWidth="8"
                            fill="none"
                        />
                        <Circle
                            cx="110"
                            cy="110"
                            r="100"
                            stroke={THEME.primary}
                            strokeWidth="8"
                            fill="none"
                            strokeDasharray={628}
                            strokeDashoffset={628 * (1 - progress)}
                            strokeLinecap="round"
                            transform="rotate(-90 110 110)"
                        />
                    </Svg>
                    <View style={styles.timerTextContainer}>
                        <Text style={styles.timerCount}>{formatTime(timeLeft)}</Text>
                        <Text style={styles.timerLabel}>{isActive ? 'TRAINING' : 'PAUSED'}</Text>
                    </View>
                </View>

                <Text style={styles.instructions}>
                    {isActive ? exercise.activeTip : exercise.startTip}
                </Text>

                <View style={styles.controls}>
                    <TouchableOpacity onPress={resetTimer} style={styles.controlBtnSec}>
                        <RotateCcw color="#fff" size={24} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={toggleTimer} style={styles.controlBtnMain}>
                        {isActive ? <Pause color="#000" size={32} /> : <Play color="#000" size={32} />}
                    </TouchableOpacity>
                    <View style={{ width: 44 }} />
                </View>
            </ScrollView>
        </View >
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.bg },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
    closeBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
    headerTitle: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '900', textAlign: 'center', marginRight: 44 },
    scrollContent: { alignItems: 'center', paddingBottom: 50, gap: 30 },
    visualSection: { width: '100%', justifyContent: 'center', alignItems: 'center', marginTop: 20 },
    visualContainer: { alignItems: 'center', justifyContent: 'center' },
    visualLabel: { color: THEME.primary, fontSize: 12, fontWeight: '700', marginTop: 15, letterSpacing: 1 },
    elevatorLabel: { color: '#555', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
    placeholderVisual: { width: 150, height: 150, borderRadius: 75, backgroundColor: '#111', justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed', borderWidth: 2, borderColor: '#222' },
    timerWrap: { width: 220, height: 220, justifyContent: 'center', alignItems: 'center' },
    timerTextContainer: { position: 'absolute', alignItems: 'center' },
    timerCount: { color: '#fff', fontSize: 48, fontWeight: '900' },
    timerLabel: { color: THEME.textMuted, fontSize: 12, fontWeight: '800', marginTop: 5, letterSpacing: 2 },
    instructions: { color: '#fff', fontSize: 16, textAlign: 'center', paddingHorizontal: 40, lineHeight: 24, marginTop: 10 },
    controls: { flexDirection: 'row', alignItems: 'center', gap: 30, marginTop: 20 },
    controlBtnSec: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#222', justifyContent: 'center', alignItems: 'center' },
    controlBtnMain: { width: 80, height: 80, borderRadius: 40, backgroundColor: THEME.primary, justifyContent: 'center', alignItems: 'center' },
});
