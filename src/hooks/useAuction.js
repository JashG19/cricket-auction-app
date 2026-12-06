import { useState, useCallback } from "react";
import { ref, set, push, get, update, remove } from "firebase/database";
import { db } from "../utils/firebaseConfig";
import { normalizeGroupName } from "../utils/auctionUtils";

export const useAuction = () => {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const createAuction = useCallback(async (auctionData) => {
    try {
      setLoading(true);
      setError(null);

      const auctionsRef = ref(db, "auctions");
      const newAuctionRef = push(auctionsRef);

      const auction = {
        ...auctionData,
        createdAt: new Date().toISOString(),
        status: "setup",
      };

      await set(newAuctionRef, auction);
      return newAuctionRef.key;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const addTeam = useCallback(async (auctionId, teamData) => {
    try {
      setLoading(true);
      setError(null);

      const teamsRef = ref(db, `auctions/${auctionId}/teams`);
      const newTeamRef = push(teamsRef);

      const team = {
        ...teamData,
        budget_remaining: teamData.budget_total,
        squad: [],
        createdAt: new Date().toISOString(),
      };

      await set(newTeamRef, team);
      return newTeamRef.key;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const addGroup = useCallback(async (auctionId, groupData) => {
    try {
      setLoading(true);
      setError(null);

      const groupsRef = ref(db, `auctions/${auctionId}/groups`);
      const newGroupRef = push(groupsRef);

      const group = {
        ...groupData,
        createdAt: new Date().toISOString(),
      };

      await set(newGroupRef, group);
      return newGroupRef.key;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const addPlayer = useCallback(async (auctionId, playerData) => {
    try {
      setLoading(true);
      setError(null);

      const playersRef = ref(db, `auctions/${auctionId}/players`);
      const newPlayerRef = push(playersRef);

      const player = {
        ...playerData,
        createdAt: new Date().toISOString(),
      };

      await set(newPlayerRef, player);
      return newPlayerRef.key;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const deletePlayer = useCallback(async (auctionId, playerId) => {
    try {
      setLoading(true);
      setError(null);

      const playerRef = ref(db, `auctions/${auctionId}/players/${playerId}`);
      await remove(playerRef);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updatePlayer = useCallback(async (auctionId, playerId, playerData) => {
    try {
      setLoading(true);
      setError(null);

      const playerRef = ref(db, `auctions/${auctionId}/players/${playerId}`);
      await update(playerRef, playerData);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAuction = useCallback(async (auctionId, updates) => {
    try {
      setLoading(true);
      setError(null);

      const auctionRef = ref(db, `auctions/${auctionId}`);
      await update(auctionRef, updates);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateTeamBudget = useCallback(async (auctionId, teamId, newBudget) => {
    try {
      setLoading(true);
      setError(null);

      const teamRef = ref(db, `auctions/${auctionId}/teams/${teamId}`);
      await update(teamRef, {
        budget_remaining: newBudget,
      });
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const addPlayerToTeam = useCallback(
    async (auctionId, teamId, playerId, soldPrice) => {
      try {
        setLoading(true);
        setError(null);

        // Add player to team squad
        const teamRef = ref(db, `auctions/${auctionId}/teams/${teamId}`);
        const teamSnapshot = await get(teamRef);
        const team = teamSnapshot.val();

        const updatedSquad = [...(team.squad || []), playerId];
        const newBudgetRemaining =
          Number(team.budget_remaining || 0) - Number(soldPrice);

        await update(teamRef, {
          squad: updatedSquad,
          budget_remaining: newBudgetRemaining,
        });

        // Mark player as sold
        const playerRef = ref(db, `auctions/${auctionId}/players/${playerId}`);
        await update(playerRef, {
          soldTo: teamId,
          soldPrice: soldPrice,
        });
      } catch (err) {
        setError(err.message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const deleteAuction = useCallback(async (auctionId) => {
    try {
      setLoading(true);
      setError(null);

      const auctionRef = ref(db, `auctions/${auctionId}`);
      await remove(auctionRef);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateGroup = useCallback(async (auctionId, groupId, groupData) => {
    try {
      setLoading(true);
      setError(null);

      const groupRef = ref(db, `auctions/${auctionId}/groups/${groupId}`);
      await update(groupRef, groupData);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteGroup = useCallback(async (auctionId, groupId) => {
    try {
      setLoading(true);
      setError(null);

      const groupRef = ref(db, `auctions/${auctionId}/groups/${groupId}`);
      await remove(groupRef);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateTeam = useCallback(async (auctionId, teamId, teamData) => {
    try {
      setLoading(true);
      setError(null);

      const teamRef = ref(db, `auctions/${auctionId}/teams/${teamId}`);
      await update(teamRef, teamData);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteTeam = useCallback(async (auctionId, teamId) => {
    try {
      setLoading(true);
      setError(null);

      const teamRef = ref(db, `auctions/${auctionId}/teams/${teamId}`);
      await remove(teamRef);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Duplicate an existing auction — copies settings, teams, groups, players,
  // and config. Group, team and player IDs are remapped to the new IDs.
  // live_state is excluded. Name is prefixed with "Copy of ".
  const duplicateAuction = useCallback(async (auctionId) => {
    try {
      setLoading(true);
      setError(null);

      // Fetch full auction data
      const snapshot = await get(ref(db, `auctions/${auctionId}`));
      const auctionData = snapshot.val();
      if (!auctionData) throw new Error("Auction not found");

      const { teams, groups, players, config, live_state, ...settings } =
        auctionData;

      // Create the new auction
      const newAuctionRef = push(ref(db, "auctions"));
      const newId = newAuctionRef.key;
      await set(newAuctionRef, {
        ...settings,
        name: `Copy of ${settings.name}`,
        createdAt: new Date().toISOString(),
      });

      // Copy groups and build old-ID → new-ID mapping
      const groupIdMap = {};
      if (groups) {
        for (const [oldId, groupData] of Object.entries(groups)) {
          const newGroupRef = push(ref(db, `auctions/${newId}/groups`));
          await set(newGroupRef, groupData);
          groupIdMap[oldId] = newGroupRef.key;
        }
      }

      // Teams and players get new IDs, and they point at each other
      // (player.soldTo → team, team.squad → players), so reserve every new
      // ID first and remap both sides. Copying them as-is left sold players
      // pointing at the original auction's teams.
      const teamRefs = {};
      for (const oldId of Object.keys(teams || {})) {
        teamRefs[oldId] = push(ref(db, `auctions/${newId}/teams`));
      }
      const playerRefs = {};
      for (const oldId of Object.keys(players || {})) {
        playerRefs[oldId] = push(ref(db, `auctions/${newId}/players`));
      }
      const newTeamId = (id) => teamRefs[id]?.key ?? id;
      const newPlayerId = (id) => playerRefs[id]?.key ?? id;

      for (const [oldId, teamData] of Object.entries(teams || {})) {
        const squad = Array.isArray(teamData.squad)
          ? teamData.squad
          : Object.values(teamData.squad || {});
        await set(teamRefs[oldId], {
          ...teamData,
          squad: squad.map(newPlayerId),
        });
      }

      // Copy players — remap group_id and soldTo to the new IDs
      for (const [oldId, playerData] of Object.entries(players || {})) {
        await set(playerRefs[oldId], {
          ...playerData,
          group_id: groupIdMap[playerData.group_id] ?? playerData.group_id,
          soldTo: playerData.soldTo ? newTeamId(playerData.soldTo) : null,
        });
      }

      // Copy config as-is
      if (config) {
        await set(ref(db, `auctions/${newId}/config`), config);
      }

      return newId;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Save auction configuration (group rules, totals, etc.)
  const saveAuctionConfig = useCallback(async (auctionId, groups) => {
    try {
      setLoading(true);
      setError(null);

      // Build groupRules from groups array
      const groupRules = {};
      groups.forEach((group, index) => {
        const groupName = normalizeGroupName(group.group_name);
        groupRules[groupName] = {
          basePrice: parseInt(group.base_price) || 0,
          minPerTeam: parseInt(group.min_per_team) || 1,
          maxPerTeam: parseInt(group.max_per_team) || 1,
          order: group.order || index + 1,
          incrementValue: parseInt(group.increment_value) || 10,
          maxBidCap: parseInt(group.max_bid_cap) || 0,
        };
      });

      // Calculate totals
      const totalPlayersPerTeam = Object.values(groupRules).reduce(
        (sum, rule) => sum + rule.maxPerTeam,
        0,
      );
      const totalMinReserve = Object.values(groupRules).reduce(
        (sum, rule) => sum + rule.basePrice * rule.minPerTeam,
        0,
      );

      // Group order for sequential mode
      const groupOrder = Object.entries(groupRules)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([name]) => name);

      const config = {
        groupRules,
        totalPlayersPerTeam,
        totalMinReserve,
        groupOrder,
        updatedAt: new Date().toISOString(),
      };

      const configRef = ref(db, `auctions/${auctionId}/config`);
      await set(configRef, config);
      return config;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAuctionConfigOrder = useCallback(
    async (auctionId, groupOrder) => {
      try {
        setLoading(true);
        setError(null);
        const configRef = ref(db, `auctions/${auctionId}/config`);
        await update(configRef, { groupOrder });
      } catch (err) {
        setError(err.message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return {
    auctions,
    loading,
    error,
    createAuction,
    addTeam,
    addGroup,
    addPlayer,
    deletePlayer,
    updatePlayer,
    updateAuction,
    updateTeamBudget,
    addPlayerToTeam,
    deleteAuction,
    updateGroup,
    deleteGroup,
    updateTeam,
    deleteTeam,
    saveAuctionConfig,
    updateAuctionConfigOrder,
    duplicateAuction,
  };
};
