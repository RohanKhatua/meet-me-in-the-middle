/**
 * Central Point Algorithm
 * 
 * This module implements a sophisticated algorithm to find the optimal
 * meeting point for a group of users, considering both geographic distance
 * and travel time fairness.
 * 
 * The algorithm uses:
 * 1. Weiszfeld's algorithm to compute the geometric median (minimizes sum of distances)
 * 2. Min-max optimization to ensure no single user has disproportionate travel
 * 3. Fairness scoring using Gini coefficient
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface TravelInfo {
  participantId: string;
  distance: number; // in meters
  duration: number; // in seconds
}

export interface CentralPointResult {
  center: LatLng;
  searchRadius: number; // in meters
  fairnessScore: number; // 0-1, higher is more fair
}

/**
 * Calculate the Euclidean distance between two points
 * Uses Haversine formula for accurate geographic distances
 */
export function haversineDistance(p1: LatLng, p2: LatLng): number {
  const R = 6371000; // Earth's radius in meters
  const lat1Rad = (p1.lat * Math.PI) / 180;
  const lat2Rad = (p2.lat * Math.PI) / 180;
  const deltaLat = ((p2.lat - p1.lat) * Math.PI) / 180;
  const deltaLng = ((p2.lng - p1.lng) * Math.PI) / 180;

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

/**
 * Calculate the simple centroid (average) of all points
 * This is used as the initial estimate for Weiszfeld's algorithm
 */
function calculateCentroid(locations: LatLng[]): LatLng {
  const n = locations.length;
  const sumLat = locations.reduce((sum, loc) => sum + loc.lat, 0);
  const sumLng = locations.reduce((sum, loc) => sum + loc.lng, 0);
  
  return {
    lat: sumLat / n,
    lng: sumLng / n,
  };
}

/**
 * Weiszfeld's algorithm to compute the geometric median
 * The geometric median minimizes the sum of distances to all points
 * 
 * @param locations Array of participant locations
 * @param maxIterations Maximum number of iterations
 * @param tolerance Convergence threshold
 */
export function calculateGeometricMedian(
  locations: LatLng[],
  maxIterations: number = 100,
  tolerance: number = 1 // meters
): LatLng {
  if (locations.length === 0) {
    throw new Error('At least one location is required');
  }
  
  if (locations.length === 1) {
    return locations[0];
  }
  
  if (locations.length === 2) {
    // For 2 points, return the midpoint
    return {
      lat: (locations[0].lat + locations[1].lat) / 2,
      lng: (locations[0].lng + locations[1].lng) / 2,
    };
  }
  
  // Start with the centroid
  let current = calculateCentroid(locations);
  
  for (let iter = 0; iter < maxIterations; iter++) {
    let sumWeightedLat = 0;
    let sumWeightedLng = 0;
    let sumWeights = 0;
    
    for (const loc of locations) {
      const dist = haversineDistance(current, loc);
      
      // Avoid division by zero
      if (dist < 0.001) continue;
      
      const weight = 1 / dist;
      sumWeightedLat += loc.lat * weight;
      sumWeightedLng += loc.lng * weight;
      sumWeights += weight;
    }
    
    if (sumWeights === 0) {
      // All points are at the same location
      return current;
    }
    
    const next: LatLng = {
      lat: sumWeightedLat / sumWeights,
      lng: sumWeightedLng / sumWeights,
    };
    
    // Check for convergence
    const movement = haversineDistance(current, next);
    if (movement < tolerance) {
      return next;
    }
    
    current = next;
  }
  
  return current;
}

/**
 * Calculate the Gini coefficient for travel times
 * 0 = perfect equality, 1 = maximum inequality
 */
export function calculateGiniCoefficient(values: number[]): number {
  if (values.length === 0) return 0;
  
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  
  let sumOfDifferences = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      sumOfDifferences += Math.abs(sorted[i] - sorted[j]);
    }
  }
  
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  if (mean === 0) return 0;
  
  return sumOfDifferences / (2 * n * n * mean);
}

/**
 * Calculate fairness score (inverse of Gini coefficient)
 * 1 = perfectly fair, 0 = completely unfair
 */
export function calculateFairnessScore(travelTimes: number[]): number {
  return 1 - calculateGiniCoefficient(travelTimes);
}

/**
 * Adjust the center point to minimize the maximum travel time
 * This helps ensure no single user has a disproportionately long journey
 * 
 * Uses gradient descent to move the point toward reducing max travel distance
 */
export function adjustForMinMax(
  center: LatLng,
  locations: LatLng[],
  iterations: number = 20
): LatLng {
  if (locations.length <= 1) return center;
  
  let adjusted = { ...center };
  const learningRate = 0.1;
  
  for (let i = 0; i < iterations; i++) {
    // Find the location with maximum distance
    let maxDist = 0;
    let farthestLoc: LatLng | null = null;
    
    for (const loc of locations) {
      const dist = haversineDistance(adjusted, loc);
      if (dist > maxDist) {
        maxDist = dist;
        farthestLoc = loc;
      }
    }
    
    if (!farthestLoc) break;
    
    // Move the center slightly toward the farthest point
    adjusted = {
      lat: adjusted.lat + learningRate * (farthestLoc.lat - adjusted.lat),
      lng: adjusted.lng + learningRate * (farthestLoc.lng - adjusted.lng),
    };
  }
  
  return adjusted;
}

/**
 * Calculate the recommended search radius based on participant spread
 * 
 * @param center The computed center point
 * @param locations All participant locations
 * @param minRadius Minimum search radius in meters
 * @param maxRadius Maximum search radius in meters
 */
export function calculateSearchRadius(
  center: LatLng,
  locations: LatLng[],
  minRadius: number = 500,
  maxRadius: number = 10000
): number {
  if (locations.length === 0) return minRadius;
  
  // Calculate the average distance from center to all participants
  const distances = locations.map(loc => haversineDistance(center, loc));
  const avgDistance = distances.reduce((a, b) => a + b, 0) / distances.length;
  
  // Search radius should be a fraction of the average distance
  // to find places that are reasonably central
  let radius = avgDistance * 0.25;
  
  // Clamp to min/max bounds
  radius = Math.max(minRadius, Math.min(maxRadius, radius));
  
  return Math.round(radius);
}

/**
 * Main function to find the optimal central meeting point
 * 
 * This combines:
 * 1. Geometric median for the initial center
 * 2. Min-max adjustment for fairness
 * 3. Calculates appropriate search radius
 */
export function findOptimalMeetingPoint(locations: LatLng[]): CentralPointResult {
  if (locations.length === 0) {
    throw new Error('At least one location is required');
  }
  
  // Step 1: Calculate geometric median
  const geometricMedian = calculateGeometricMedian(locations);
  
  // Step 2: Adjust for min-max fairness
  const adjustedCenter = adjustForMinMax(geometricMedian, locations);
  
  // Step 3: Calculate distances for fairness scoring
  const distances = locations.map(loc => haversineDistance(adjustedCenter, loc));
  
  // Step 4: Calculate fairness score
  const fairnessScore = calculateFairnessScore(distances);
  
  // Step 5: Determine search radius
  const searchRadius = calculateSearchRadius(adjustedCenter, locations);
  
  return {
    center: adjustedCenter,
    searchRadius,
    fairnessScore,
  };
}

/**
 * Get the bounding box that encompasses all locations
 * Useful for map viewport calculations
 */
export function getBoundingBox(locations: LatLng[]): {
  north: number;
  south: number;
  east: number;
  west: number;
} {
  if (locations.length === 0) {
    return { north: 0, south: 0, east: 0, west: 0 };
  }
  
  return {
    north: Math.max(...locations.map(l => l.lat)),
    south: Math.min(...locations.map(l => l.lat)),
    east: Math.max(...locations.map(l => l.lng)),
    west: Math.min(...locations.map(l => l.lng)),
  };
}
