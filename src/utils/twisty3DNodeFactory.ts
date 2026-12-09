import { TwistyPlayer } from 'cubing/twisty';
import type { Object3D } from 'three';

// Configuration constants
const PUZZLE_SCALE_FACTOR = 5; // Scale multiplier for puzzle objects in the force graph
const PUZZLE_LOAD_TIMEOUT_MS = 10000; // Maximum time to wait for puzzle object creation
const PUZZLE_INIT_POLL_INTERVAL_MS = 50; // Polling interval for puzzle initialization check
const PUZZLE_INIT_MAX_WAIT_MS = 2000; // Maximum time for initial polling

// Cache to store pre-created puzzle objects
const puzzleCache = new Map<string, Object3D>();
const loadingPromises = new Map<string, Promise<Object3D | null>>();
const playerInstances = new Map<string, TwistyPlayer>();

// Store all puzzle objects for rotation management
const allPuzzleObjects: Object3D[] = [];

/**
 * Creates a Three.js Object3D from a cubing.js TwistyPlayer for use in 3D graphs.
 * 
 * @param alg - The algorithm string to display on the puzzle
 * @param setupAlg - Optional setup algorithm to apply before the main algorithm
 * @returns Promise<Object3D | null> - A Three.js object that can be used in vue-force-graph
 */
async function createTwisty3DNodeAsync(
  alg: string = '',
  setupAlg: string = 'x2'
): Promise<Object3D | null> {
  try {
    // Create a small visible container at the bottom of the screen
    // The TwistyPlayer needs to be in the viewport for WebGL rendering to work
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.bottom = '0';
    container.style.left = '0';
    container.style.width = '50px';
    container.style.height = '50px';
    container.style.opacity = '0.01'; // Nearly invisible but still rendered
    container.style.pointerEvents = 'none';
    container.style.zIndex = '-1';
    document.body.appendChild(container);

    // Create a TwistyPlayer instance with minimal size
    const twistyPlayer = new TwistyPlayer({
      alg: alg || "U U'", // Default to a neutral algorithm if empty
      experimentalSetupAlg: setupAlg,
      experimentalSetupAnchor: 'end',
      visualization: '3D',
      background: 'none',
      controlPanel: 'none',
    });

    // Set a small size for the player
    twistyPlayer.style.width = '50px';
    twistyPlayer.style.height = '50px';

    // Append to DOM to trigger rendering
    container.appendChild(twistyPlayer);

    // Store the player instance for cleanup
    const key = alg || 'empty';
    playerInstances.set(key, twistyPlayer);

    // Poll for puzzle object readiness instead of fixed delay
    const waitForPuzzleObject = async (): Promise<Object3D | null> => {
      const start = Date.now();
      while (Date.now() - start < PUZZLE_INIT_MAX_WAIT_MS) {
        const obj = await twistyPlayer.experimentalCurrentThreeJSPuzzleObject();
        if (obj) return obj as unknown as Object3D;
        await new Promise(res => setTimeout(res, PUZZLE_INIT_POLL_INTERVAL_MS));
      }
      return null;
    };

    // Get the Three.js Object3D from the TwistyPlayer with timeout
    const puzzleObject = await Promise.race([
      waitForPuzzleObject(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), PUZZLE_LOAD_TIMEOUT_MS))
    ]);

    if (!puzzleObject) {
      console.warn('Failed to get puzzle object for algorithm (timeout or unavailable):', alg);
      // Clean up the container
      document.body.removeChild(container);
      playerInstances.delete(key);
      return null;
    }

    // Scale the puzzle to an appropriate size for the force graph
    puzzleObject.scale.set(PUZZLE_SCALE_FACTOR, PUZZLE_SCALE_FACTOR, PUZZLE_SCALE_FACTOR);
    
    // Track this puzzle object for rotation management
    allPuzzleObjects.push(puzzleObject);

    // Don't remove the container yet - the player needs to stay connected
    // for animation to continue working
    // We'll clean it up when the cache is cleared

    return puzzleObject;
  } catch (error) {
    console.error('Error creating Twisty 3D node:', error);
    // Clean up any created elements
    const key = alg || 'empty';
    const player = playerInstances.get(key);
    if (player?.parentElement?.parentElement) {
      player.parentElement.parentElement.removeChild(player.parentElement);
    }
    playerInstances.delete(key);
    return null;
  }
}

/**
 * Pre-loads puzzle objects for all nodes in the graph.
 * This should be called before rendering to ensure all objects are cached.
 * 
 * @param nodeAlgs - Array of algorithm strings to pre-load
 */
export async function preloadTwisty3DNodes(nodeAlgs: string[]): Promise<void> {
  const promises = nodeAlgs.map(async (alg) => {
    const key = alg || 'empty';
    if (!puzzleCache.has(key) && !loadingPromises.has(key)) {
      const promise = createTwisty3DNodeAsync(alg);
      loadingPromises.set(key, promise);
      
      const obj = await promise;
      if (obj) {
        puzzleCache.set(key, obj);
      }
      loadingPromises.delete(key);
    } else {
      // Return resolved promise for already-cached items
      return Promise.resolve();
    }
  });
  
  await Promise.all(promises);
}

/**
 * Gets a cached Twisty 3D node or returns null if not yet loaded.
 * This is a synchronous function suitable for use with vue-force-graph's nodeThreeObject.
 * 
 * @param alg - The algorithm string
 * @returns Object3D | null - The cached puzzle object or null
 */
export function getTwisty3DNode(alg: string = ''): Object3D | null {
  const key = alg || 'empty';
  return puzzleCache.get(key) || null;
}

/**
 * Gets all puzzle objects for rotation management.
 * @returns Array of all loaded puzzle Object3D instances
 */
export function getAllPuzzleObjects(): Object3D[] {
  return allPuzzleObjects;
}

/** A live cube for playing one alg, driven by setting its timestamp. See createPlaybackCube. */
export interface PlaybackCube {
  /** The cubing.js puzzle object, at scale 1. */
  object: Object3D;
  /** Length of the alg at tempoScale 1, in ms. */
  duration: number;
  /** Moves the pieces to `ms` into the alg (0 = the case, duration = solved). */
  setTimestamp(ms: number): void;
  dispose(): void;
}

/**
 * Makes a hidden TwistyPlayer for one alg, with the same setup as the cached cubes
 * (x2, anchored at the end), so timestamp 0 is the node's case and the end is solved.
 * Not cached: animating it affects only this object. Hint stickers are off, as on the
 * baked XR cubes.
 *
 * Driven by timestamp rather than play(): cubing's playback advances from
 * window.requestAnimationFrame, which doesn't fire in an immersive WebXR session.
 * Setting the timestamp reaches the pieces through cubing's prop listeners, which
 * run on setTimeout and promises, so it works from renderer.setAnimationLoop.
 * The pieces lag the call by a timer tick.
 */
export async function createPlaybackCube(alg: string): Promise<PlaybackCube | null> {
  const container = document.createElement('div');
  container.style.cssText =
    'position:fixed;bottom:0;left:0;width:50px;height:50px;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.appendChild(container);
  const player = new TwistyPlayer({
    alg,
    experimentalSetupAlg: 'x2',
    experimentalSetupAnchor: 'end',
    visualization: '3D',
    background: 'none',
    controlPanel: 'none',
    hintFacelets: 'none',
  });
  player.style.width = '50px';
  player.style.height = '50px';
  container.appendChild(player);
  const dispose = () => container.remove();
  try {
    player.timestamp = 0;
    const [object, timeRange] = await Promise.race([
      Promise.all([player.experimentalCurrentThreeJSPuzzleObject(), player.experimentalModel.timeRange.get()]),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), PUZZLE_LOAD_TIMEOUT_MS)),
    ]);
    return {
      object: object as unknown as Object3D,
      duration: timeRange.end - timeRange.start,
      setTimestamp: (ms) => {
        player.timestamp = timeRange.start + ms;
      },
      dispose,
    };
  } catch (error) {
    console.warn('Could not create a playback cube for', alg, error);
    dispose();
    return null;
  }
}

/**
 * Clears the puzzle cache and cleans up DOM elements.
 */
export function clearTwisty3DCache(): void {
  // Clean up player instances
  playerInstances.forEach((player) => {
    if (player.parentElement) {
      const container = player.parentElement;
      if (container.parentElement) {
        container.parentElement.removeChild(container);
      }
    }
  });
  
  puzzleCache.clear();
  loadingPromises.clear();
  playerInstances.clear();
  allPuzzleObjects.length = 0; // Clear array
}
