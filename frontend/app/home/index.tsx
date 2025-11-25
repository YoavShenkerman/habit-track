import React, { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { View, Text, StyleSheet, Alert, TouchableOpacity, ActivityIndicator } from "react-native";
import {Stack, useRouter} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import api from "@/app/services/api";

export default function HomeScreen() {
    const router = useRouter();
    const [userName, setUserName] = useState<string>("");
    const [loading, setLoading] = useState(true);

    // Get user's name to display
    useEffect(() => {
        const getUserName = async () => {
            try {
                const token = await SecureStore.getItemAsync("access_token");
                if (token) {
                    const res = await api.get("/auth/get_user_name");

                    setUserName(res.data.name || "User");
                }
            } catch (error) {
                console.log("Failed to load user name", error);
            } finally {
                setLoading(false);
            }
        };

        getUserName();
    }, []);

    const handleLogout = async () => {
        Alert.alert("Logout", "Are you sure you want to logout?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Logout",
                style: "destructive",
                onPress: async () => {
                    // Attempt to logout from server, but proceed with local logout regardless of outcome
                    try {
                        await api.post("/auth/logout");
                    } catch (error) {
                        console.log("Server logout failed, forcing local logout", error);
                    } finally {
                        await SecureStore.deleteItemAsync("access_token");
                        if (router.canGoBack()) {
                            router.dismissAll();
                        }
                        router.replace("/login");
                    }
                }
            }
        ]);
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "Home Page" }} />

            <View style={styles.header}>
                <View>
                    <Text style={styles.welcomeText}>Welcome back,</Text>
                    {loading ? (
                        <ActivityIndicator size="small" color="#2e78b7" style={{ alignSelf: 'flex-start' }} />
                    ) : (
                        <Text style={styles.userNameText}>{userName}</Text>
                    )}
                </View>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutIconBtn}>
                    <Ionicons name="log-out-outline" size={24} color="#FF5252" />
                </TouchableOpacity>
            </View>

            <View style={styles.menuContainer}>

                <TouchableOpacity
                    style={styles.card}
                    onPress={() => router.push("/habits")}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconContainer, { backgroundColor: "#e3f2fd" }]}>
                        <Ionicons name="list-circle" size={32} color="#2196F3" />
                    </View>
                    <View style={styles.cardContent}>
                        <Text style={styles.cardTitle}>My Habits</Text>
                        <Text style={styles.cardSubtitle}>Track your daily progress</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={24} color="#ccc" />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.card}
                    onPress={() => router.push("/groups")}
                    activeOpacity={0.7}
                >
                    <View style={[styles.iconContainer, { backgroundColor: "#e8f5e9" }]}>
                        <Ionicons name="people-circle" size={32} color="#4CAF50" />
                    </View>
                    <View style={styles.cardContent}>
                        <Text style={styles.cardTitle}>My Groups</Text>
                        <Text style={styles.cardSubtitle}>Compete with friends</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={24} color="#ccc" />
                </TouchableOpacity>

            </View>

            <View style={styles.footer}>
                <Text style={styles.footerText}>"Consistency is key."</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
        paddingTop: 60,
        paddingHorizontal: 20
    },

    // Header
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 30
    },
    welcomeText: {
        fontSize: 16,
        color: "#888",
        fontWeight: "500"
    },
    userNameText: {
        fontSize: 28,
        fontWeight: "bold",
        color: "#333"
    },
    logoutIconBtn: {
        padding: 10,
        backgroundColor: "#fff",
        borderRadius: 12,
        elevation: 2,
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 }
    },

    // Menu
    menuContainer: {
        gap: 15
    },
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "white",
        padding: 20,
        borderRadius: 20,
        elevation: 3, // Shadow for Android
        shadowColor: "#000", // Shadow for iOS
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 }
    },
    iconContainer: {
        width: 50,
        height: 50,
        borderRadius: 15,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 15
    },
    cardContent: {
        flex: 1
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: "bold",
        color: "#333",
        marginBottom: 2
    },
    cardSubtitle: {
        fontSize: 13,
        color: "#999"
    },

    // Footer
    footer: {
        flex: 1,
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 40
    },
    footerText: {
        fontStyle: "italic",
        color: "#bbb",
        fontSize: 14
    }
});