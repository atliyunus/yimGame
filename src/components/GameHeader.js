import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const GameHeader = ({
    difficulty,
    timer,
    onPause,
    theme,
    customRightComponent
}) => {
    const formatTime = (s) => `${Math.floor(s / 60) < 10 ? '0' : ''}${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`;

    return (
        <View style={[styles.headerCard, { backgroundColor: theme.surface }]}>
            <View style={styles.headerRow}>
                {/* Difficulty / Level Badge */}
                {difficulty && (
                    <View style={[styles.badge, { backgroundColor: theme.bg, borderColor: theme.gridLine }]}>
                        <Text style={[styles.badgeText, { color: theme.textDark }]}>{difficulty}</Text>
                    </View>
                )}

                {/* Timer */}
                <View style={styles.timerBox}>
                    <Ionicons name="time-outline" size={16} color={theme.textDark} />
                    <Text style={[styles.timerText, { color: theme.textDark }]}>{formatTime(timer)}</Text>
                </View>

                {/* Right Side: Custom Component or Pause Button */}
                <View style={styles.rightContainer}>
                    {customRightComponent}
                    {onPause && (
                        <TouchableOpacity onPress={onPause} style={[styles.pauseBtn, { backgroundColor: theme.bg }]}>
                            <Ionicons name="pause" size={20} color={theme.primary} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    headerCard: {
        width: '100%',
        borderRadius: 16,
        padding: 15,
        marginBottom: 15,
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowOffset: { width: 0, height: 4 }
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    badge: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1
    },
    badgeText: {
        fontWeight: '800',
        fontSize: 12
    },
    timerBox: {
        flexDirection: 'row',
        alignItems: 'center'
    },
    timerText: {
        marginLeft: 5,
        fontWeight: 'bold',
        fontFamily: 'monospace',
        fontSize: 16
    },
    rightContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10
    },
    pauseBtn: {
        padding: 8,
        borderRadius: 8
    }
});

export default GameHeader;
