import { useState, useCallback } from "react";
import { View, TouchableOpacity, RefreshControl } from "react-native";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { Button, ButtonText } from "@/components/ui/button";
import { Input, InputField } from "@/components/ui/input";
import { BlockedAppInfo } from "@/services/AppBlockerService";
import { ShieldAlert, Settings } from "lucide-react-native";
import { useAppBlockerStore } from "@/store/useAppBlockerStore";
import { FlashList } from "@shopify/flash-list";
import AppItem from "@/components/AppItem";
import { useFocusEffect } from "expo-router";

export default function Tab2() {
  const {
    apps,
    hasPermission,
    hasAccessibility,
    hasBatteryOptimization,
    loading,
    checkPermissions,
    requestPermissions,
    requestAccessibility,
    loadApps,

    toggleAppBlock,
    toggleAppBlockDuringEvent,
    requestBatteryOptimizationDisable,
  } = useAppBlockerStore();

  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedApp, setSelectedApp] = useState<BlockedAppInfo | null>(null);

  useFocusEffect(
    useCallback(() => {
      checkPermissions();
      return () => {};
    }, [checkPermissions])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await checkPermissions();
    await loadApps(true);
    setRefreshing(false);
  }, [loadApps, checkPermissions]);

  const handleToggleAppBlock = useCallback(
    async (app: BlockedAppInfo) => {
      await toggleAppBlock(app);
    },
    [toggleAppBlock]
  );

  const handleToggleAppBlockDuringEvent = useCallback(
    async (app: BlockedAppInfo) => {
      await toggleAppBlockDuringEvent(app);
    },
    [toggleAppBlockDuringEvent]
  );

  const handleBatteryOptimize = async () => {
    await requestBatteryOptimizationDisable();
    setTimeout(() => {
      checkPermissions();
    }, 2000);
  };

  const uniqueApps = apps.filter(
    (app, index, self) =>
      index === self.findIndex((a) => a.packageName === app.packageName)
  );

  const filteredApps = uniqueApps.filter(
    (app) =>
      app.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.packageName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderItem = useCallback(
    ({ item }: { item: BlockedAppInfo }) => (
      <AppItem
        app={item}
        onToggle={handleToggleAppBlock}
        onToggleDuringEvent={handleToggleAppBlockDuringEvent}
        onSelect={setSelectedApp}
        isSelected={selectedApp?.packageName === item.packageName}
      />
    ),
    [handleToggleAppBlock, handleToggleAppBlockDuringEvent, selectedApp]
  );

  if (!hasPermission) {
    return (
      <View className='flex-1 bg-[#161616] items-center justify-center p-6'>
        <ShieldAlert size={80} color='#FF6B6B' />
        <Heading className='font-ndot text-2xl mt-6 text-center'>
          Permission Required
        </Heading>
        <Text className='text-center mt-4 text-gray-400 mb-8 font-ndot'>
          To block apps and track usage, we need access to Usage Stats. This
          allows us to monitor app usage time and enforce limits.
        </Text>
        <Button
          onPress={requestPermissions}
          className='bg-blue-600 px-8 py-3 rounded-xl'>
          <ButtonText className='text-white font-ndot'>
            Grant Permission
          </ButtonText>
        </Button>
      </View>
    );
  }

  if (loading && apps.length === 0) {
    return (
      <View className='flex-1 bg-[#161616] items-center justify-center'>
        <Text className='text-gray-400 font-ndot'>Loading apps...</Text>
      </View>
    );
  }

  return (
    <View className='flex-1 bg-[#161616] py-[64px]'>
      {!hasAccessibility && (
        <TouchableOpacity
          onPress={requestAccessibility}
          className='mx-6 mt-4 p-4 bg-orange-500/20 border border-orange-500/50 rounded-xl'>
          <View className='flex-row items-center'>
            <ShieldAlert size={20} color='#F97316' />
            <View className='flex-1 ml-3'>
              <Text className='text-orange-500 font-ndot mb-1'>
                Enable App Blocking
              </Text>
              <Text className='text-orange-300 text-sm font-ndot'>
                Tap to enable accessibility service to actually block apps
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      )}

      {!hasBatteryOptimization && (
        <TouchableOpacity
          onPress={handleBatteryOptimize}
          className='mx-6 mt-4 p-4 bg-blue-500/20 border border-blue-500/50 rounded-xl'>
          <View className='flex-row items-center'>
            <Settings size={20} color='#3B82F6' />
            <View className='flex-1 ml-3'>
              <Text className='text-blue-500 font-ndot mb-1'>
                Enable Background Reliability
              </Text>
              <Text className='text-blue-300 text-sm font-ndot'>
                Prevent the app from being put to sleep to ensure timely updates
              </Text>
            </View>
          </View>
        </TouchableOpacity>
      )}
      <View className='px-6 py-4'>
        <Input className='bg-[#1E1E1E] border-gray-700'>
          <InputField
            placeholder='Search apps...'
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor='#666'
            className='text-white font-ndot'
          />
        </Input>
      </View>

      <View className='flex-1 px-6'>
        {filteredApps.length === 0 ? (
          <View className='items-center justify-center py-12'>
            <Text className='text-gray-500 font-ndot'>No apps found</Text>
          </View>
        ) : (
          <FlashList
            data={filteredApps}
            renderItem={renderItem}
            estimatedItemSize={100}
            keyExtractor={(item) => item.packageName}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor='#666'
              />
            }
          />
        )}
      </View>

      <View className='absolute bottom-0 w-full p-4 border-t border-gray-800 bg-[#1A1A1A]'>
        <View className='flex-row justify-around'>
          <View className='items-center'>
            <Text className='text-2xl font-ndot text-white'>
              {uniqueApps.filter((a) => a.isBlocked).length}
            </Text>
            <Text className='text-gray-500 text-xs mt-1 font-ndot'>
              Blocked Apps
            </Text>
          </View>

          <View className='items-center'>
            <Text className='text-2xl font-ndot text-white'>
              {uniqueApps.length}
            </Text>
            <Text className='text-gray-500 text-xs mt-1 font-ndot'>
              Total Apps
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
