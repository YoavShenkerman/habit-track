import React, { useEffect, useState } from "react";
import { View, Text, FlatList, Button, StyleSheet, Alert, TouchableOpacity } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import { API_URL } from "@/constants/url";

interface Group {
    id: number;
    name: string;
    code: string;
}

export default function GroupsScreen() {
    const [groups, setGroups] = useState<Group[]>([]);
    const router = useRouter();

    const fetchGroups = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");
            if (!token) return;

            const response = await fetch(`${API_URL}/groups/`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) {
                const data = await response.json();
                Alert.alert("Error", data.detail || "Failed to fetch groups");
                return;
            }

            const data = await response.json();
            setGroups(data);
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to fetch groups");
        }
    };

    useEffect(() => {
        fetchGroups();
    }, []);

    const renderItem = ({ item }: { item: Group }) => (
        <TouchableOpacity
            style={styles.groupItem}
            onPress={() => router.push(`../groups/${item.id}`)}
        >
            <Text style={styles.groupName}>{item.name}</Text>
            <Text>Code: {item.code}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <Button title="Create New Group" onPress={() => router.push("../groups/create")} />
            <FlatList
                data={groups}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                contentContainerStyle={{ marginTop: 20 }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20 },
    groupItem: {
        padding: 15,
        borderRadius: 8,
        backgroundColor: "#e0f7fa",
        marginBottom: 10,
    },
    groupName: { fontSize: 18, fontWeight: "bold" },
});
