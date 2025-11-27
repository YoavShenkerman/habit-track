import React, { useCallback, useState, useMemo } from "react";
import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    TouchableOpacity,
    Alert,
    Share,
    RefreshControl,
    ScrollView
} from "react-native";
import {useLocalSearchParams, useRouter, useFocusEffect, Stack} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import api from "@/app/services/api";

interface GroupDetail {
    id: number;
    name: string;
    code: string;
    habit: {
        name: string;
        unit: string;
        target: number;
        frequency_per_week: number;
    };
    admin_id: number
}

interface LeaderboardEntry {
    user_id: number;
    user_name: string;
    monthly_log_sum?: number;
    alltime_log_sum?: number;
}

export default function GroupDashboard() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [group, setGroup] = useState<GroupDetail | null>(null);

    const [monthlyLeaderboard, setMonthlyLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [allTimeLeaderboard, setAllTimeLeaderboard] = useState<LeaderboardEntry[]>([]);

    const [myLogs, setMyLogs] = useState<any[]>([]);
    const [myStats, setMyStats] = useState<any>(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<number | null>(null);

    const isSunday = new Date().getDay() === 0;

    const fetchData = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");
            if (!token) {
                router.replace("/login");
                return;
            }

            const decoded: any = jwtDecode(token);
            const userId = await decoded.user_id;
            setCurrentUserId(userId)

            // Create an array of promises to fetch all data in parallel
            const promises: Promise<any>[] = [
                api.get<GroupDetail>(`/groups/${id}`),
                api.get<{ leaderboard: LeaderboardEntry[] }>(`/groups/${id}/leaderboard/monthly`),
                api.get<{ leaderboard: LeaderboardEntry[] }>(`/groups/${id}/leaderboard/alltime`),
                api.get<any[]>(`/group_habit_logs/${id}`),
                api.get(`/groups/${id}/members/${userId}/stats`)
            ];


            const results = await Promise.all(promises);

            setGroup(results[0].data);
            setMonthlyLeaderboard(results[1].data.leaderboard);
            setAllTimeLeaderboard(results[2].data.leaderboard);
            setMyLogs(results[3].data);
            setMyStats(results[4].data);


        } catch (error) {
            console.log("Error loading group", error);
            Alert.alert("Error", "Failed to load group data");
            router.back();
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [id])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    // Calculate Personal Stats: All Time and Recent (Last 2 Weeks)
    const { allTimeStats, recentStats } = useMemo(() => {
        if (!myStats?.weekly_stats || myStats.weekly_stats.length === 0) {
            return { allTimeStats: null, recentStats: null };
        }

        const allWeeks = myStats.weekly_stats;

        // Calculate All-Time Stats
        const totalSuccess = allWeeks.reduce((acc: number, curr: any) => acc + (curr.success_days || 0), 0);
        const totalLogs = allWeeks.reduce((acc: number, curr: any) => acc + (curr.total_logs || 0), 0);

        const sumAvgValue = allWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);

        const allTime = {
            avg_value: allWeeks.length > 0 ? sumAvgValue / allWeeks.length : 0,
            success_rate: totalLogs > 0 ? totalSuccess / totalLogs : 0
        };

        // Calculate Recent Stats (Last 2 Weeks)
        // Use slice to get the last two weeks
        const lastTwoWeeks = allWeeks.slice(-2);

        const recentSuccess = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.success_days || 0), 0);
        const recentLogs = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.total_logs || 0), 0);
        const sumRecentAvg = lastTwoWeeks.reduce((acc: number, curr: any) => acc + (curr.avg_value || 0), 0);

        const recent = lastTwoWeeks.length > 0 ? {
            avg_value: sumRecentAvg / lastTwoWeeks.length,
            success_rate: recentLogs > 0 ? recentSuccess / recentLogs : 0
        } : null;

        return {
            allTimeStats: allTime,
            recentStats: recent
        };
    }, [myStats]);

    // Copy Group Code to Clipboard
    const copyCodeToClipboard = async () => {
        if (group?.code) {
            await Clipboard.setStringAsync(group.code);
            Alert.alert("Copied!", "Group code copied to clipboard.");
        }
    };

    // Share Group Link
    const shareGroup = async () => {
        if (!group) return;
        try {
            await Share.share({
                message: `Join my group "${group.name}" on Habit Tracker! Use code: ${group.code}`,
            });
        } catch (error) {
            console.log(error);
        }
    };

    const handleLeaveGroup = async () => {
        Alert.alert("Leave Group", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Leave",
                style: "destructive",
                onPress: async () => {
                    try {
                        await api.post(`/groups/${id}/leave`);
                        router.replace("/groups");
                    } catch (error: any) {
                        Alert.alert("Error", "Failed to leave group");
                    }
                }
            }
        ]);
    };

    const handleDeleteGroup = async () => {
        Alert.alert("Delete Group", "Are you sure? This action cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete Group",
                style: "destructive",
                onPress: async () => {
                    try {
                        await api.delete(`/groups/${id}`);
                        router.replace("/groups");
                    } catch (error: any) {
                        Alert.alert("Error", "Failed to delete group");
                    }
                }
            }
        ]);
    };

    const renderLeaderboardRow = (item: LeaderboardEntry, index: number, type: 'monthly' | 'alltime') => {
        let rankIcon = null;
        if (index === 0) rankIcon = "🥇";
        else if (index === 1) rankIcon = "🥈";
        else if (index === 2) rankIcon = "🥉";
        else rankIcon = `${index + 1}.`;

        const value = type === 'monthly' ? item.monthly_log_sum : item.alltime_log_sum;

        return (
            <View key={item.user_id} style={styles.leaderboardRow}>
                <View style={styles.rankContainer}>
                    <Text style={styles.rankText}>{rankIcon}</Text>
                    <Text style={styles.memberName}>{item.user_name}</Text>
                </View>
                <Text style={styles.scoreText}>
                    {value ?? 0} {group?.habit.unit === 'time' ? 'mins' : 'reps'}
                </Text>
            </View>
        );
    };

    // Loading State
    if (loading && !refreshing) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;

    // No Group Found
    if (!group) return null;

    const isAdmin = currentUserId === group.admin_id;

    // Main Render
    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <Stack.Screen options={{ title: "Group Page" }} />

            <View style={styles.header}>
                <View style={styles.headerTopRow}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    {isAdmin && (
                        <TouchableOpacity onPress={() => router.push(`/groups/${id}/edit`)}>
                            <Ionicons name="create-outline" size={24} color="#2e78b7" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity style={styles.codeContainer} onPress={copyCodeToClipboard}>
                    <Text style={styles.codeLabel}>CODE:</Text>
                    <Text style={styles.codeText}>{group.code}</Text>
                    <Ionicons name="copy-outline" size={16} color="#2e78b7" style={{ marginLeft: 5 }} />
                </TouchableOpacity>

                <View style={styles.headerActions}>
                    <TouchableOpacity onPress={shareGroup} style={styles.headerActionBtn}>
                        <Ionicons name="share-social-outline" size={18} color="#2e78b7" />
                        <Text style={styles.headerActionText}>Share</Text>
                    </TouchableOpacity>

                    <View style={styles.separator} />

                    <TouchableOpacity
                        onPress={() => router.push(`/groups/${id}/members`)}
                        style={styles.headerActionBtn}
                    >
                        <Ionicons name="people-outline" size={18} color="#2e78b7" />
                        <Text style={styles.headerActionText}>Members</Text>
                    </TouchableOpacity>

                    {/* Only Admin can view join requests */}
                    {isAdmin && (
                        <>
                            <View style={styles.separator} />
                            <TouchableOpacity
                                onPress={() => router.push(`/groups/${id}/requests`)}
                                style={styles.headerActionBtn}
                            >
                                <Ionicons name="person-add-outline" size={18} color="#2e78b7" />
                                <Text style={styles.headerActionText}>Requests</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            <View style={styles.habitCard}>
                <Text style={styles.cardTitle}>The Challenge</Text>
                <Text style={styles.habitName}>{group.habit.name}</Text>
                <Text style={styles.habitDetail}>
                    Goal: {group.habit.target} {group.habit.unit === "time"? "minutes":"reps"} / {group.habit.frequency_per_week}x week
                </Text>

                <TouchableOpacity
                    style={styles.logButton}
                    onPress={() => router.push(`/groups/${id}/add_log`)}
                >
                    <Text style={styles.logButtonText}>+ Add Progress Log</Text>
                </TouchableOpacity>
            </View>

            {/* AI Weekly Summary only on Sunday */}
            {isSunday && (
                <View style={{ marginHorizontal: 16, marginBottom: 15 }}>
                    <TouchableOpacity
                        style={styles.summaryBtn}
                        onPress={() => router.push(`/groups/${id}/weekly_summary`)}
                    >
                        <Text style={styles.summaryBtnText}>View My Weekly AI Summary!</Text>
                    </TouchableOpacity>
                </View>
            )}

            {/*  My Progress (Dots)  */}
            <View style={styles.sectionContainer}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <Text style={styles.sectionTitle}>My Progress (Last 14 Days)</Text>
                    <TouchableOpacity onPress={() => router.push(`/groups/${id}/history`)}>
                        <Text style={{ color: "#2e78b7", fontWeight: "bold" }}>View All & Edit</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.recentLogsRow}>
                    {Array.from({ length: 14 }).map((_, i) => {
                        const date = new Date();
                        date.setDate(date.getDate() - (13 - i));

                        const year = date.getFullYear();
                        const month = String(date.getMonth() + 1).padStart(2, '0');
                        const day = String(date.getDate()).padStart(2, '0');
                        const dateStr = `${year}-${month}-${day}`;

                        const dailyLog = myLogs.find(log => {
                            const logDate = log.date ? log.date.split('T')[0] : "";
                            return logDate === dateStr;
                        });

                        let dotColor = "#ddd";
                        if (dailyLog) {
                            const target = group?.habit.target || 0

                            if (dailyLog.value >= target) {
                                dotColor = "#4CAF50"; // Green for success
                            } else{
                                dotColor = "#FFC107"; // Amber for logged but below target
                            }
                        }

                        const isToday = i === 13;

                        return (
                            <View key={i} style={{ alignItems: "center", width: 20 }}>
                                <View style={[
                                    styles.dayDot,
                                    { backgroundColor: dotColor },
                                    isToday && { borderWidth: 2, borderColor: "#333" }
                                ]} />
                                <Text style={{ fontSize: 8, color: "#666", marginTop: 2 }}>
                                    {date.getDate()}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            </View>

            {/* Last 2 Weeks Stats (Personal) */}
            {recentStats && (
                <View style={styles.statsContainer}>
                    <Text style={styles.statsHeader}>My Last 2 Weeks Performance</Text>
                    <View style={styles.statsRow}>
                        <View style={[styles.statsBox, { backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' }]}>
                            <Text style={styles.statsLabel}>Avg Value</Text>
                            <Text style={[styles.statsValue, { color: '#2e7d32' }]}>
                                {recentStats.avg_value.toFixed(1)}
                            </Text>
                        </View>
                        <View style={[styles.statsBox, { backgroundColor: '#e8f5e9', borderColor: '#c8e6c9' }]}>
                            <Text style={styles.statsLabel}>Success Rate</Text>
                            <Text style={[styles.statsValue, { color: '#2e7d32' }]}>
                                {(recentStats.success_rate * 100).toFixed(0)}%
                            </Text>
                        </View>
                    </View>
                </View>
            )}

            {/* All-Time Stats (Personal) */}
            {allTimeStats && (
                <View style={styles.statsContainer}>
                    <Text style={styles.statsHeader}>My All-Time Performance</Text>
                    <View style={styles.statsRow}>
                        <View style={styles.statsBox}>
                            <Text style={styles.statsLabel}>Avg Value</Text>
                            <Text style={styles.statsValue}>
                                {allTimeStats.avg_value.toFixed(1)}
                            </Text>
                        </View>
                        <View style={styles.statsBox}>
                            <Text style={styles.statsLabel}>Success Rate</Text>
                            <Text style={styles.statsValue}>
                                {(allTimeStats.success_rate * 100).toFixed(0)}%
                            </Text>
                        </View>
                    </View>
                </View>
            )}

            {/* Monthly Leaderboard */}
            <View style={styles.leaderboardContainer}>
                <Text style={styles.sectionTitle}>🏆 Monthly Leaderboard</Text>
                {monthlyLeaderboard.length > 0 ? (
                    monthlyLeaderboard.map((item, index) => renderLeaderboardRow(item, index, 'monthly'))
                ) : (
                    <Text style={styles.emptyText}>No activity yet this month.</Text>
                )}
            </View>

            {/* All-Time Leaderboard */}
            <View style={styles.leaderboardContainer}>
                <Text style={styles.sectionTitle}>🔥 All-Time Leaderboard</Text>
                {allTimeLeaderboard.length > 0 ? (
                    allTimeLeaderboard.map((item, index) => renderLeaderboardRow(item, index, 'alltime'))
                ) : (
                    <Text style={styles.emptyText}>No activity yet.</Text>
                )}
            </View>

            <View style={styles.footer}>
                {isAdmin ? (
                    <TouchableOpacity onPress={handleDeleteGroup} style={styles.deleteGroupBtn}>
                        <Ionicons name="trash-outline" size={18} color="white" />
                        <Text style={styles.deleteGroupText}>Delete Group</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity onPress={handleLeaveGroup}>
                        <Text style={styles.leaveText}>Leave Group</Text>
                    </TouchableOpacity>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f5f5f5" },

    // Header
    header: {
        backgroundColor: "white",
        padding: 20,
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: "#eee"
    },
    headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 5 },
    groupName: { fontSize: 26, fontWeight: "bold", color: "#333" },

    codeContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#e3f2fd",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 15
    },
    codeLabel: { fontSize: 12, color: "#666", marginRight: 5 },
    codeText: { fontSize: 16, fontWeight: "bold", color: "#2e78b7", letterSpacing: 1 },

    headerActions: { flexDirection: 'row', alignItems: 'center' },
    headerActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5 },
    headerActionText: { color: "#2e78b7", fontWeight: "600" },
    separator: { width: 1, height: 15, backgroundColor: "#ccc", marginHorizontal: 15 },

    // Cards
    habitCard: { margin: 16, padding: 20, backgroundColor: "white", borderRadius: 12, elevation: 3 },
    cardTitle: { fontSize: 14, color: "#888", fontWeight: "bold", marginBottom: 5, textTransform: "uppercase" },
    habitName: { fontSize: 22, fontWeight: "bold", color: "#333", marginBottom: 5 },
    habitDetail: { fontSize: 16, color: "#555", marginBottom: 15 },
    logButton: { backgroundColor: "#4CAF50", padding: 12, borderRadius: 8, alignItems: "center" },
    logButtonText: { color: "white", fontWeight: "bold", fontSize: 16 },

    // AI Button
    summaryBtn: { backgroundColor: "#673AB7", padding: 15, borderRadius: 12, alignItems: "center", elevation: 3 },
    summaryBtnText: { color: "white", fontWeight: "bold", fontSize: 16 },

    // My Progress
    sectionContainer: { marginHorizontal: 16, marginBottom: 20 },
    sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 10, color: "#444" },
    recentLogsRow: { flexDirection: "row", justifyContent: "space-between", backgroundColor: "white", padding: 15, borderRadius: 8 },
    dayDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 2 },

    // Stats Styles (Personal)
    statsContainer: { marginHorizontal: 16, marginBottom: 20 },
    statsHeader: { fontSize: 18, fontWeight: "bold", marginBottom: 10, color: "#444" },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    statsBox: {
        flex: 1,
        backgroundColor: '#e3f2fd',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        elevation: 1,
        borderWidth: 1,
        borderColor: '#bbdefb'
    },
    statsLabel: { fontSize: 14, color: '#555', marginBottom: 5 },
    statsValue: { fontSize: 24, fontWeight: 'bold', color: '#1565c0' },

    // Leaderboards
    leaderboardContainer: { marginHorizontal: 16, marginBottom: 20 },
    leaderboardRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "white", padding: 15, borderRadius: 8, marginBottom: 8 },
    rankContainer: { flexDirection: "row", alignItems: "center" },
    rankText: { fontSize: 18, marginRight: 10, width: 30, textAlign: "center" },
    memberName: { fontSize: 16, fontWeight: "500", color: "#333" },
    scoreText: { fontSize: 16, fontWeight: "bold", color: "#2e78b7" },
    emptyText: { textAlign: "center", color: "#999", marginTop: 5 },

    // Footer
    footer: { padding: 20, alignItems: "center", paddingBottom: 50 },
    leaveText: { color: "red", fontSize: 16, fontWeight: "600" },
    deleteGroupBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E53935', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8 },
    deleteGroupText: { color: "white", fontWeight: "bold", marginLeft: 5 }
});