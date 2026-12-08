import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Dimensions,
  Modal,
  ActivityIndicator,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useTheme } from "../hooks";
import { getBackendUrl } from "../services/api";

interface ImageGallerySliderProps {
  images: string[];
  visible: boolean;
  onClose: () => void;
  onDelete?: (index: number) => void;
  initialIndex?: number;
  canDelete?: boolean;
  isDeleting?: boolean;
}

const { width, height } = Dimensions.get("window");

// ============================================================
// Memoized Components (prevent unnecessary re-renders)
// ============================================================

// 🚀 Skeleton Loader - Memoized
const ImageSkeletonLoader = React.memo(({ color }: { color: string }) => (
  <View
    style={{
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    }}
  >
    <ActivityIndicator size="large" color={color} />
    <Text style={{ color, fontSize: 12, fontWeight: "500" }}>
      Chargement...
    </Text>
  </View>
));

// 🖼️ Fallback Image - Memoized
const FallbackImage = React.memo(({ color }: { color: string }) => (
  <View
    style={{
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: color,
      opacity: 0.1,
    }}
  >
    <Text style={{ fontSize: 48, marginBottom: 8 }}>🖼️</Text>
    <Text
      style={{
        fontSize: 13,
        color: color,
        fontWeight: "600",
        textAlign: "center",
      }}
    >
      Image non disponible
    </Text>
  </View>
));

// 📍 Image Indicator Dots - Memoized
const IndicatorDots = React.memo(
  ({
    currentIndex,
    length,
    onPress,
    color,
  }: {
    currentIndex: number;
    length: number;
    onPress: (index: number) => void;
    color: string;
  }) => (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 6,
        paddingVertical: 12,
      }}
    >
      {Array.from({ length }).map((_, index) => (
        <TouchableOpacity
          key={index}
          onPress={() => onPress(index)}
          style={{
            width: currentIndex === index ? 24 : 8,
            height: 8,
            backgroundColor: currentIndex === index ? color : color + "40",
            borderRadius: 4,
          }}
        />
      ))}
    </View>
  )
);

// 🎬 Thumbnail Item - Memoized
const ThumbnailItem = React.memo(
  ({
    uri,
    isActive,
    onPress,
    color,
  }: {
    uri: string;
    isActive: boolean;
    onPress: () => void;
    color: string;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{
        width: 60,
        height: 60,
        borderWidth: isActive ? 2 : 1,
        borderColor: isActive ? color : color + "40",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <Image
        source={{ uri }}
        style={{ width: "100%", height: "100%" }}
        resizeMode="cover"
      />
    </TouchableOpacity>
  )
);

// ============================================================
// Main Component
// ============================================================

export default function ImageGallerySlider({
  images,
  visible,
  onClose,
  onDelete,
  initialIndex = 0,
  canDelete = false,
  isDeleting = false,
}: ImageGallerySliderProps) {
  const { colors } = useTheme();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [imageLoadState, setImageLoadState] = useState<
    Record<number, "loading" | "loaded" | "error">
  >({});
  const flatListRef = useRef<FlatList>(null);
  const timeoutRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  // ✅ Reset state when modal opens
  useEffect(() => {
    if (visible) {
      setCurrentIndex(initialIndex);
      setImageLoadState({});
    }
  }, [visible, initialIndex]);

  // ✅ Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      Object.values(timeoutRef.current).forEach((timeout) =>
        clearTimeout(timeout)
      );
      timeoutRef.current = {};
    };
  }, []);

  // ✅ Initialize loading for current image
  useEffect(() => {
    if (!visible || !images?.[currentIndex]) return;

    const imageKey = currentIndex;

    // Don't retry if already loaded or errored
    if (
      imageLoadState[imageKey] === "loaded" ||
      imageLoadState[imageKey] === "error"
    ) {
      return;
    }

    console.log(`📸 Image ${imageKey}: loading start`);
    setImageLoadState((prev) => ({ ...prev, [imageKey]: "loading" }));

    // Clear existing timeout
    if (timeoutRef.current[imageKey]) {
      clearTimeout(timeoutRef.current[imageKey]);
    }

    // Timeout after 20 seconds
    timeoutRef.current[imageKey] = setTimeout(() => {
      setImageLoadState((prev) => {
        if (prev[imageKey] === "loading") {
          console.warn(`⏱️ Image ${imageKey}: timeout`);
          return { ...prev, [imageKey]: "error" };
        }
        return prev;
      });
    }, 20000);
  }, [currentIndex, visible, images]);

  // ✅ Image event handlers
  const handleImageLoadStart = useCallback(() => {
    const url = getBackendUrl(images[currentIndex]);
    console.log(`📸 Image ${currentIndex}: onLoadStart - ${url}`);
    // Don't change state if already loaded
    if (imageLoadState[currentIndex] === "loaded") return;
    setImageLoadState((prev) => ({ ...prev, [currentIndex]: "loading" }));
  }, [currentIndex, imageLoadState]);

  const handleImageLoadEnd = useCallback(() => {
    console.log(`📸 Image ${currentIndex}: loaded ✅`);
    setImageLoadState((prev) => ({ ...prev, [currentIndex]: "loaded" }));

    // Clear timeout on success
    if (timeoutRef.current[currentIndex]) {
      clearTimeout(timeoutRef.current[currentIndex]);
      delete timeoutRef.current[currentIndex];
    }
  }, [currentIndex]);

  const handleImageError = useCallback(() => {
    const url = getBackendUrl(images[currentIndex]);
    console.warn(`❌ Image ${currentIndex}: error - ${url}`);
    setImageLoadState((prev) => ({ ...prev, [currentIndex]: "error" }));

    // Clear timeout on error
    if (timeoutRef.current[currentIndex]) {
      clearTimeout(timeoutRef.current[currentIndex]);
      delete timeoutRef.current[currentIndex];
    }
  }, [currentIndex]);

  // ✅ Navigate between images
  const handlePrevious = useCallback(() => {
    if (currentIndex > 0) {
      const newIndex = currentIndex - 1;
      setCurrentIndex(newIndex);
      flatListRef.current?.scrollToIndex({
        index: newIndex,
        animated: true,
      });
    }
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      const newIndex = currentIndex + 1;
      setCurrentIndex(newIndex);
      flatListRef.current?.scrollToIndex({
        index: newIndex,
        animated: true,
      });
    }
  }, [currentIndex, images.length]);

  // ✅ Handle FlatList scroll
  const handleScroll = useCallback(
    (event: any) => {
      const contentOffsetX = event.nativeEvent.contentOffset.x;
      const newIndex = Math.round(contentOffsetX / width);
      if (newIndex !== currentIndex && newIndex < images.length) {
        setCurrentIndex(newIndex);
      }
    },
    [currentIndex, images.length]
  );

  if (!images || images.length === 0) return null;

  const currentImage = images[currentIndex];
  const isLoading = imageLoadState[currentIndex] === "loading";
  const isError = imageLoadState[currentIndex] === "error";
  const isLoaded = imageLoadState[currentIndex] === "loaded";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#00000095" }} edges={["top", "bottom"]}>
        {/* Header with SafeArea Top */}
        <SafeAreaView edges={["top"]} style={{ backgroundColor: "#00000080" }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: "700",
                color: "white",
              }}
            >
              Photo {currentIndex + 1}/{images.length}
            </Text>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <X size={24} color="white" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        {/* Image Container - FlatList for swipe navigation */}
        <View style={{ flex: 1, justifyContent: "center" }}>
          <FlatList
            ref={flatListRef}
            data={images}
            renderItem={({ index }) => (
              <View
                style={{
                  width,
                  height: "100%",
                  justifyContent: "center",
                  alignItems: "center",
                  position: "relative",
                }}
              >
                {/* 🚀 Skeleton Loader - Only show during loading */}
                {index === currentIndex && isLoading && !isError && (
                  <ImageSkeletonLoader color={colors.primary} />
                )}

                {/* 🖼️ Fallback if error */}
                {index === currentIndex && isError && (
                  <FallbackImage color={colors.primary} />
                )}

                {/* Main Image - Show unless there's an explicit error */}
                {!isError && (
                  <Image
                    source={{ uri: getBackendUrl(images[index]) }}
                    style={{
                      width: "100%",
                      height: "100%",
                    }}
                    resizeMode="contain"
                    onLoadStart={index === currentIndex ? handleImageLoadStart : undefined}
                    onLoadEnd={index === currentIndex ? handleImageLoadEnd : undefined}
                    onError={index === currentIndex ? handleImageError : undefined}
                  />
                )}

                {/* Navigation Arrows */}
                {images.length > 1 && (
                  <>
                    {currentIndex > 0 && (
                      <TouchableOpacity
                        onPress={handlePrevious}
                        style={{
                          position: "absolute",
                          left: 16,
                          backgroundColor: "#00000060",
                          borderRadius: 24,
                          padding: 8,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <ChevronLeft size={24} color="white" strokeWidth={2} />
                      </TouchableOpacity>
                    )}

                    {currentIndex < images.length - 1 && (
                      <TouchableOpacity
                        onPress={handleNext}
                        style={{
                          position: "absolute",
                          right: 16,
                          backgroundColor: "#00000060",
                          borderRadius: 24,
                          padding: 8,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <ChevronRight size={24} color="white" strokeWidth={2} />
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </View>
            )}
            keyExtractor={(_, index) => `image-${index}`}
            horizontal
            pagingEnabled
            scrollEnabled={images.length > 1}
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={100}
            directionalLockEnabled
          />
        </View>

        {/* Indicator Dots */}
        {images.length > 1 && (
          <IndicatorDots
            currentIndex={currentIndex}
            length={images.length}
            onPress={(index) => {
              setCurrentIndex(index);
              flatListRef.current?.scrollToIndex({
                index,
                animated: true,
              });
            }}
            color={colors.primary}
          />
        )}

        {/* Thumbnails */}
        {images.length > 1 && (
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 12,
              paddingBottom: 20,
              backgroundColor: "#00000080",
              gap: 8,
            }}
          >
            <FlatList
              data={images}
              renderItem={({ index, item }) => (
                <ThumbnailItem
                  uri={getBackendUrl(item)}
                  isActive={index === currentIndex}
                  onPress={() => {
                    setCurrentIndex(index);
                    flatListRef.current?.scrollToIndex({
                      index,
                      animated: true,
                    });
                  }}
                  color={colors.primary}
                />
              )}
              keyExtractor={(_, index) => `thumb-${index}`}
              horizontal
              showsHorizontalScrollIndicator={false}
            />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
