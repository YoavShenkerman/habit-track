import React, { useCallback, useState } from "react";
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    Button
} from "react-native";
import {useRouter, useFocusEffect, Stack} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import api from "@/app/services/api";

interface Group {
    id: number;
    name: string;
    code: string;
    habit: {
        name: string;
        unit: string;
        target: number;
        frequency_per_week: number;
    };
}

interface JoinRequest {
    id: number;
    group_id: number;
    group_name: string;
}

export default function GroupsScreen() {
    const router = useRouter();

    const [groups, setGroups] = useState<Group[]>([]);
    const [pendingRequests, setPendingRequests] = useState<JoinRequest[]>([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        try {
            // Fetch groups and pending join requests concurrently
            const [groupsRes, requestsRes] = await Promise.all([
                api.get<Group[]>("/groups/"),
                api.get<JoinRequest[]>("/groups/my_join_requests")
            ]);

            setGroups(groupsRes.data);
            setPendingRequests(requestsRes.data);

        } catch (error) {
            console.log("Error fetching groups data", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // Fetch data when screen is focused
    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const cancelRequest = async (requestId: number) => {
        try {
            await api.delete(`/groups/my_join_requests/${requestId}/delete`);
            setPendingRequests(prev => prev.filter(r => r.id !== requestId));
        } catch (error) {
            console.log("Failed to cancel request");
        }
    };

    const renderGroupItem = ({ item }: { item: Group }) => (
        <TouchableOpacity
            style={styles.groupCard}
            onPress={() => router.push(`/groups/${item.id}`)}
        >
            <View style={styles.groupHeader}>
                <Text style={styles.groupName}>{item.name}</Text>
                <Ionicons name="chevron-forward" size={20} color="#ccc" />
            </View>
            {item.habit ? (
                <Text style={styles.groupHabit}>
                    {item.habit.name}: {item.habit.target} {item.habit.unit === "time"? "minutes":"reps"}/{item.habit.frequency_per_week} days
                </Text>
            ) : (
                <Text style={styles.groupHabit}>No active habit</Text>
            )}
        </TouchableOpacity>
    );

    const renderRequestItem = ({ item }: { item: JoinRequest }) => (
        <View style={styles.requestCard}>
            <View>
                <Text style={styles.requestTitle}>Request to join:</Text>
                <Text style={styles.requestGroupName}>{item.group_name}</Text>
                <Text style={styles.pendingStatus}>⏳ Pending Admin Approval</Text>
            </View>
            <TouchableOpacity onPress={() => cancelRequest(item.id)}>
                <Ionicons name="trash-outline" size={20} color="red" />
            </TouchableOpacity>
        </View>
    );

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "My Groups" }} />

            <View style={styles.actionsRow}>
                <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#2e78b7' }]}
                    onPress={() => router.push("/groups/create")}
                >
                    <Ionicons name="add-circle-outline" size={20} color="white" />
                    <Text style={styles.actionBtnText}>Create Group</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#4CAF50' }]}
                    onPress={() => router.push("/groups/join")}
                >
                    <Ionicons name="enter-outline" size={20} color="white" />
                    <Text style={styles.actionBtnText}>Join with Code</Text>
                </TouchableOpacity>
            </View>

            {loading && !refreshing ? (
                <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 20 }} />
            ) : (
                <FlatList
                    data={groups}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderGroupItem}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                    ListHeaderComponent={
                        pendingRequests.length > 0 ? (
                            <View style={styles.pendingSection}>
                                <Text style={styles.sectionTitle}>Pending Requests</Text>
                                {pendingRequests.map(req => (
                                    <View key={req.id}>{renderRequestItem({ item: req })}</View>
                                ))}
                            </View>
                        ) : null
                    }
                    ListEmptyComponent={
                        !loading && groups.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>You are not in any groups yet.</Text>
                                <Text style={styles.subText}>Create one or join friends!</Text>
                            </View>
                        ) : null
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 16, backgroundColor: "#f5f5f5" },

    // Actions
    actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 10,
        elevation: 2
    },
    actionBtnText: { color: 'white', fontWeight: 'bold', marginLeft: 5 },

    // Sections
    sectionTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10, color: '#666' },

    // Group Card
    groupCard: {
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
    },
    groupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
    groupName: { fontSize: 18, fontWeight: 'bold', color: '#333' },
    groupHabit: { fontSize: 14, color: '#555', marginTop: 4 },

    pendingSection: { marginBottom: 20 },
    requestCard: {
        backgroundColor: '#fff3cd',
        padding: 12,
        borderRadius: 8,
        marginBottom: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ffeeba'
    },
    requestTitle: { fontSize: 12, color: '#856404' },
    requestGroupName: { fontSize: 16, fontWeight: 'bold', color: '#856404' },
    pendingStatus: { fontSize: 12, fontStyle: 'italic', marginTop: 2, color: '#856404' },

    emptyContainer: { alignItems: 'center', marginTop: 40 },
    emptyText: { fontSize: 18, fontWeight: 'bold', color: '#888' },
    subText: { color: '#aaa', marginTop: 5 }
});